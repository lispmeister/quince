"""Disposable Linux namespaces only. Start through run.sh."""

import hashlib
import json
import os
from pathlib import Path
import secrets
import select
import socket
import struct
import subprocess
import sys
import time
import tempfile
from contextlib import ExitStack

RENDEZVOUS = ("192.0.2.1", 41000)
SIDES = (1, 2)


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def command(*args, stdin=None):
    return subprocess.run(
        args, input=stdin, text=True, stdout=subprocess.PIPE, check=True, timeout=3
    ).stdout


def in_net(pid, *args):
    return ["nsenter", "--net", "--target", str(pid), *args]


def stop(process):
    if process.poll() is None:
        process.kill()
    process.wait(timeout=2)


def namespace(stack):
    keeper = subprocess.Popen(["unshare", "--net", "sleep", "265"])
    stack.callback(stop, keeper)
    deadline = time.monotonic() + 2
    while os.readlink(f"/proc/{keeper.pid}/ns/net") == os.readlink("/proc/self/ns/net"):
        require(keeper.poll() is None and time.monotonic() < deadline, "network namespace unavailable")
        time.sleep(0.005)
    return keeper.pid


def attach(side, router, peer, ports):
    def gateway(*args):
        command(*in_net(router, "ip", *args))

    def client(*args):
        command(*in_net(peer, "ip", *args))

    uplink = f"external{side}"
    outside = f"192.0.2.{side + 1}"
    inside = f"10.71.{side}"
    port = ports[side]
    command("ip", "link", "add", uplink, "type", "veth", "peer", "name", "wan0")
    command("ip", "link", "set", "wan0", "netns", str(router))
    command("ip", "link", "set", uplink, "master", "public0", "up")
    command("ip", "link", "add", "lan0", "type", "veth", "peer", "name", "client0")
    command("ip", "link", "set", "lan0", "netns", str(router))
    command("ip", "link", "set", "client0", "netns", str(peer))
    gateway("address", "add", outside + "/24", "dev", "wan0")
    gateway("address", "add", inside + ".1/24", "dev", "lan0")
    gateway("link", "set", "wan0", "up")
    gateway("link", "set", "lan0", "up")
    client("address", "add", inside + ".2/24", "dev", "client0")
    client("link", "set", "client0", "up")
    client("link", "set", "lo", "up")
    client("route", "add", "192.0.2.0/24", "via", inside + ".1")
    command(*in_net(router, "sh", "-c", "echo 1 > /proc/sys/net/ipv4/ip_forward"))
    # Force one stable external port for this peer regardless of destination.
    # Return packets for existing flows are translated back in prerouting.
    # Other UDP packets to the gateway go to INPUT and increment the counter.
    command(*in_net(router, "nft", "-f", "-"), stdin=f"""
table ip lab {{
    chain ingress {{
        type filter hook input priority filter; policy drop;
        iifname "wan0" ip saddr 192.0.2.1 udp sport 41001 udp dport {port} counter drop comment "unsolicited"
        iifname "wan0" ip saddr 192.0.2.{4 - side} udp sport {ports[3 - side]} udp dport {port} counter drop comment "one-sided"
    }}
    chain transit {{
        type filter hook forward priority filter; policy drop;
        iifname "lan0" oifname "wan0" ip saddr {inside}.2 udp sport 30000 accept
        iifname "wan0" oifname "lan0" ct state established ip daddr {inside}.2 udp dport 30000 accept
    }}
    chain translate {{
        type nat hook postrouting priority srcnat; policy accept;
        oifname "wan0" ip saddr {inside}.2 udp sport 30000 snat to {outside}:{port}
    }}
}}
""")
    return outside, port


def wait_drop(router, reason):
    deadline = time.monotonic() + 2
    while time.monotonic() < deadline:
        rules = json.loads(command(*in_net(router, "nft", "-j", "list", "chain", "ip", "lab", "ingress")))
        for entry in rules["nftables"]:
            rule = entry.get("rule", {})
            if rule.get("comment") != reason:
                continue
            for expr in rule["expr"]:
                if expr.get("counter", {}).get("packets", 0) >= 1:
                    return
        time.sleep(0.01)
    raise RuntimeError(f"expected a {reason} UDP drop on gateway {router}")


def coordinate(relay, routers, expected):
    endpoints = {}
    keys = {}
    for _ in SIDES:
        data, address = relay.recvfrom(2048)
        require(len(data) == 33 and data[0] in SIDES, "invalid peer registration")
        side = data[0]
        require(side not in endpoints and address == expected[side], "unexpected SNAT mapping")
        endpoints[side] = address
        keys[side] = data[1:]
        print(f"peer {side} observed at {address[0]}:{address[1]}", flush=True)

    # Same source IP as the rendezvous but a different port. Neither endpoint
    # has sent to this tuple, so both routers must reject these datagrams.
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as unsolicited:
        unsolicited.bind((RENDEZVOUS[0], 41001))
        for side in SIDES:
            unsolicited.sendto(b"unsolicited", endpoints[side])
            wait_drop(routers[side], "unsolicited")
    print("both gateways blocked unsolicited ingress", flush=True)

    for side in SIDES:
        host, port = endpoints[3 - side]
        offer = socket.inet_aton(host) + struct.pack("<H", port) + keys[3 - side]
        relay.sendto(offer, endpoints[side])
    for side in SIDES:
        flight, address = relay.recvfrom(2048)
        require(address == endpoints[side] and len(flight) >= 48, "unexpected Noise IK flight")
        relay.sendto(flight, endpoints[3 - side])

    # The first side starts alone. Wait for the second gateway to actually
    # drop that direct probe before allowing the second peer to send to it.
    relay.sendto(b"GO", endpoints[1])
    wait_drop(routers[2], "one-sided")
    print("gateway 2 blocked the one-sided punch", flush=True)
    relay.sendto(b"GO", endpoints[2])
    return endpoints


def deliver_mail(stack, cli, peers, endpoints):
    base = os.path.realpath(stack.enter_context(tempfile.TemporaryDirectory()))
    accounts = {i: os.path.join(base, str(i)) for i in SIDES}

    def invoke(i, *args):
        return in_net(peers[i], cli, accounts[i], *args)

    keys = {i: command(*invoke(i, "init")).strip() for i in SIDES}
    for i in SIDES:
        command(*invoke(i, "allow", keys[3 - i]))
    env = {k: v for k, v in os.environ.items() if not k.startswith("QUINCE_")}
    env["QUINCE_PUNCH_PORT"] = "30000"
    host, port = endpoints[1]
    receiver = subprocess.Popen(invoke(2, "punch-receive", keys[1], host, str(port)), env=env)
    stack.callback(stop, receiver)
    host, port = endpoints[2]
    result = subprocess.run(invoke(1, "send", keys[2], host, str(port), "Two networks",
                                  "signed mail across two gateways"),
                            env=env, text=True, capture_output=True, timeout=14)
    require(result.returncode == 0, f"outbound SMTP failed {result.stdout} {result.stderr}")
    require(receiver.wait(timeout=4) == 0, "inbound SMTP failed")
    message_id = command(*invoke(2, "inbox")).strip()
    require(result.stdout.strip() == f"sent {message_id}", "SMTP receipt differs from inbox")
    mime = command(*invoke(2, "read", message_id))
    require("X-Quince-Signature:" in mime and "signed mail across two gateways" in mime,
            "missing signed mail")
    print("PASS  signed Quince SMTP between two private networks")


def automatic_rules(side, router, scenario):
    private = f"10.71.{side}.2"
    outside = f"192.0.2.{side + 1}"
    blocked = scenario in ("blocked", "blocked-js")
    one_way = 'iifname "wan0" ip saddr 192.0.2.3 drop' if scenario == "one-way" and side == 1 else ""
    random = scenario == "random"
    # Two distinct ranges guarantee destination-dependent mappings. Only
    # responses to a previously opened outgoing UDP flow may cross a gateway.
    ranges = ""
    if random:
        ranges = f"""
        udp dport 41101 snat to {outside}:51000-51999 fully-random
        udp dport 41102 snat to {outside}:52000-52999 fully-random
        """
    permitted = "ip daddr 192.0.2.1" if blocked else "ip daddr 192.0.2.0/24"
    command(*in_net(router, "nft", "-f", "-"), stdin=f"""
delete table ip lab
table ip lab {{
    chain ingress {{ type filter hook input priority filter; policy drop; }}
    chain transit {{
        type filter hook forward priority filter; policy drop;
        {one_way}
        iifname "lan0" oifname "wan0" ip saddr {private} {permitted} meta l4proto udp accept
        iifname "wan0" oifname "lan0" ct state established ip daddr {private} meta l4proto udp accept
    }}
    chain translate {{
        type nat hook postrouting priority srcnat; policy accept;
        {ranges}
        oifname "wan0" ip saddr {private} meta l4proto udp snat to {outside}
    }}
}}
""")


def expect_line(child, prefix, seconds=12):
    end = time.monotonic() + seconds
    lines = []
    pending = b""
    while time.monotonic() < end:
        if not select.select([child.stdout], [], [], max(0, end - time.monotonic()))[0]:
            break
        chunk = os.read(child.stdout.fileno(), 4096)
        if not chunk:
            break
        pending += chunk
        while b"\n" in pending:
            line, pending = pending.split(b"\n", 1)
            line = line.decode()
            lines.append(line)
            if line.startswith(prefix):
                return lines
    raise RuntimeError(f"expected {prefix!r}, got {lines} (exit {child.poll()})")


def automatic(stack, cli, peers, routers, scenario):
    for i in SIDES:
        automatic_rules(i, routers[i], scenario)
    base = os.path.realpath(stack.enter_context(tempfile.TemporaryDirectory()))
    accounts = {i: os.path.join(base, str(i)) for i in SIDES}

    def invoke(i, *args):
        return in_net(peers[i], cli, accounts[i], *args)

    keys = {i: command(*invoke(i, "init")).strip() for i in SIDES}
    host = RENDEZVOUS[0]
    if scenario == "blocked-js":
        fixture = str(Path(__file__).with_name("relay.mjs"))
        relay = subprocess.Popen(["node", fixture, keys[1], keys[2]], stdout=subprocess.PIPE)
        stack.callback(stop, relay)
        _, port, relay_key = expect_line(relay, "ready ")[0].split()
        route = {"host": host, "port": int(port), "publicKey": relay_key}
    else:
        relay_root = os.path.join(base, "relay")
        relay_key = command(cli, relay_root, "init").strip()
        for i in SIDES:
            command(cli, relay_root, "allow", keys[i])
        role = "relay-serve" if scenario == "blocked" else "relay-live"
        relay = subprocess.Popen([cli, relay_root, role, host, "0", "0"], stdout=subprocess.PIPE)
        stack.callback(stop, relay)
        port, owner = map(int, expect_line(relay, "")[0].split())
        route = {"host": host, "port": port, "ownerPort": owner, "publicKey": relay_key}
    if scenario in ("stable", "blocked"):
        seed_root = os.path.join(base, "private-seed")
        for i in SIDES:
            command(cli, seed_root, "allow", keys[i])
        seed = subprocess.Popen([cli, seed_root, "bootstrap", host, "0"], stdout=subprocess.PIPE)
        stack.callback(stop, seed)
        ports = [int(expect_line(seed, "bootstrap ")[0].split()[1])]
    else:
        ports = [41101, 41102]
    config = {
        "bootstrap": [{"host": host, "port": p} for p in ports],
        "allowedHosts": ["192.0.2.2", "192.0.2.3"],
        "relay": route,
        "smtpPort": 0, "httpPort": 0, "pop3Port": 0,
    }
    services = {}
    for i in SIDES:
        command(*invoke(i, "allow", keys[3-i]))
        command(*invoke(i, "configure", "-"), stdin=json.dumps(config))
        child = subprocess.Popen(invoke(i, "run"), stdout=subprocess.PIPE)
        stack.callback(stop, child)
        expect_line(child, "registered ")
        services[i] = child
    expected = "direct" if scenario == "stable" else "relay"
    # Reverse delivery on each persistent relay to check both token-owner roles and require
    # fresh credentials on the same pair of long-running native services.
    for sender in SIDES if scenario in ("blocked", "blocked-js") else (1,):
        recipient = 3 - sender
        body = f"automatic route {sender} to {recipient}"
        receipt = command(*invoke(sender, "enqueue", keys[recipient], scenario, body)).strip()
        message_id = receipt.split()[1]
        sent = expect_line(services[sender], "sent " + message_id, 18)
        require("route " + expected in sent, f"unexpected route for {scenario}: {sent}")
        require(command(*invoke(recipient, "inbox")).strip() == message_id, "missing automatic mail")
        mime = command(*invoke(recipient, "read", message_id))
        require("X-Quince-Signature:" in mime and body in mime
                and f"From: user@{keys[sender]}.quincemail.com" in mime
                and f"To: user@{keys[recipient]}.quincemail.com" in mime, "missing signed content")
        require(not command(*invoke(sender, "queue")), "delivered mail still queued")
        if expected == "relay":
            forwarded = expect_line(relay, "forwarded ")[-1].split()
            require(int(forwarded[1]) > 0, "no encrypted traffic forwarded")
            if scenario == "blocked-js":
                require(int(forwarded[2]) == recipient, "the receiver should own the selected token")
        else:
            require(relay.poll() is None, "direct delivery used the relay")
    if scenario == "blocked-js":
        relay.terminate()
    if scenario == "blocked":
        transfer_routes(invoke, accounts, keys, services, routers)
        require(relay.poll() is None, "persistent relay stopped after delivery")
    elif expected == "relay":
        require(relay.wait(timeout=3) == 0, "relay failed")
    for child in services.values():
        child.terminate()
    for child in services.values():
        require(child.wait(timeout=8) == 0, "service did not stop cleanly")
    print(f"PASS  key-only signed mail, {scenario} mapping via {expected}", flush=True)


def transfer_routes(invoke, accounts, keys, services, routers):
    # Begin with no peer-to-peer route. Pull through an authorized blind
    # relay, then resume on a new direct session with the same signed offer.
    name = "routes.bin"
    source = Path(accounts[1], "media", name)
    target = Path(accounts[2], "media", keys[1], name)
    with source.open("wb") as stream:
        for i in range(256):
            stream.write(bytes([i]) * (1024 * 1024))
    receipt = subprocess.run(invoke(1, "enqueue", keys[2], "Route change", "QFILE/1", "--file", name),
                             text=True, capture_output=True, check=True, timeout=30).stdout
    message = receipt.split()[1]
    expect_line(services[1], "sent " + message, 25)

    def transfer(side):
        return json.loads(command(*invoke(side, "transfers", "--all")))

    def progress(check, timeout=55):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            item = transfer(2)
            if check(item):
                return item
            time.sleep(0.06)
        raise RuntimeError(f"transfer timed out at {item}")

    expect_line(services[2], "route relay", 25)
    first = progress(lambda f: f["verified"] >= 1024 * 1024)
    require(not target.exists(), "partial exposed through media")
    note = command(*invoke(1, "enqueue", keys[2], "Concurrent", "During a relay pull")).split()[1]
    # The relay can serve one pair at once. Let the current file slice
    # finish and make sure ordinary mail has an opportunity to proceed.
    expect_line(services[1], "sent " + note, 45)
    during = transfer(2)
    require(0 < during["verified"] < during["total"], "mail stalled until file completion")
    progress(lambda f: f["verified"] > during["verified"])
    command(*invoke(2, "disallow", keys[1]))
    blocked = progress(lambda f: f["state"] == "blocked")
    require(blocked["verified"] >= first["verified"] and not target.exists(), "revocation lost")
    for i in SIDES:
        automatic_rules(i, routers[i], "stable")
    time.sleep(0.5)
    require(transfer(2)["verified"] == blocked["verified"], "wrote bytes while revoked")
    command(*invoke(2, "allow", keys[1]))
    command(*invoke(2, "transfers", "resume", first["id"]))
    expect_line(services[2], "route direct", 35)
    done = progress(lambda f: f["receipt"], 85)
    require(done["id"] == first["id"] and transfer(1)["receipt"], "missing final receipt")
    with source.open("rb") as a, target.open("rb") as b:
        require(hashlib.file_digest(a, "sha256").digest() == hashlib.file_digest(b, "sha256").digest(),
                "changed file after route change")
    inbox = command(*invoke(2, "inbox")).splitlines()
    require(inbox.count(message) == 1 and inbox.count(note) == 1, "duplicate mail")
    print(f"PASS  256 MiB relay to direct resume at {blocked['verified']} bytes, "
          f"concurrent mail at {during['verified']} bytes", flush=True)


def run(adapter, parent_net, cli=None):
    # Refuse a direct invocation outside the launcher, even by root.
    own_net = os.readlink("/proc/self/ns/net")
    uid_map = Path("/proc/self/uid_map").read_text().split()
    require(os.getpid() == 1 and own_net != parent_net and len(uid_map) == 3
            and uid_map[0] == "0" and uid_map[2] == "1"
            and socket.if_nameindex() == [(1, "lo")], "start the NAT lab through run.sh")
    with ExitStack() as stack:
        command("ip", "link", "add", "public0", "type", "bridge")
        command("ip", "address", "add", "192.0.2.1/24", "dev", "public0")
        command("ip", "link", "set", "public0", "up")
        routers = {i: namespace(stack) for i in SIDES}
        peers = {i: namespace(stack) for i in SIDES}
        ports = {i: 10000 + secrets.randbelow(10000) for i in SIDES}
        expected = {i: attach(i, routers[i], peers[i], ports) for i in SIDES}
        children = {}
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as relay:
            relay.settimeout(5)
            relay.bind(RENDEZVOUS)
            for i in SIDES:
                child = subprocess.Popen(in_net(peers[i], adapter, str(i)), stdout=subprocess.PIPE, text=True)
                stack.callback(stop, child)
                children[i] = child
            endpoints = coordinate(relay, routers, expected)

        for i, child in children.items():
            output, _ = child.communicate(timeout=16)
            host, port = endpoints[3 - i]
            require(child.returncode == 0, f"peer {i} exited {child.returncode}")
            require(output.strip() == f"peer {i} authenticated 32768 bytes from {host}:{port}",
                    f"peer {i} reported unexpected result: {output}")
            print(output.strip())
        print("PASS  Noise IK via rendezvous, then direct encrypted UDX both ways")
        if cli:
            deliver_mail(stack, cli, peers, endpoints)
            seeds = subprocess.Popen(["node", str(Path(__file__).with_name("seeds.mjs"))], stdout=subprocess.PIPE)
            stack.callback(stop, seeds)
            expect_line(seeds, "ready")
            for scenario in ("one-way", "stable", "blocked", "random", "blocked-js"):
                with ExitStack() as active:
                    automatic(active, cli, peers, routers, scenario)


if __name__ == "__main__":
    run(*sys.argv[1:])
