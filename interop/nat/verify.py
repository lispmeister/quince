"""Disposable Linux namespaces only. Start through run.sh."""

import json
import os
from pathlib import Path
import secrets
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
    keeper = subprocess.Popen(["unshare", "--net", "sleep", "30"])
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
    base = stack.enter_context(tempfile.TemporaryDirectory())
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


if __name__ == "__main__":
    run(*sys.argv[1:])
