"""Live authenticated presence and introductions on a private native seed."""

from contextlib import ExitStack
import fcntl
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
from transfers import Account, wait
from directory import refused


def api(account, path, body=None, sse=False):
    conn = http.client.HTTPConnection("127.0.0.1", account.ports["http_port"], timeout=12)
    headers = {"Authorization": "Bearer " + account.run("token"), "Content-Type": "application/json"}
    conn.request("GET" if body is None else "POST", "/api/" + path,
                 None if body is None else json.dumps(body), headers)
    response = conn.getresponse()
    assert response.status in (200, 202), (path, response.status)
    if sse:
        return response
    try:
        return json.loads(response.read())
    finally:
        conn.close()


def view(account, key):
    return json.loads(account.run("peers", "show", key))["presence"]


def invitation(account, key):
    for line in account.run("introductions").splitlines():
        entry = json.loads(line)
        if entry["request"]["id"] == key:
            return entry["state"]


def manual_contacts(base, cli, stack):
    a, b = [Account(base, name, cli, stack) for name in ("sender", "reader")]
    a.run("allow", b.key)
    b.run("allow", a.key)
    (a.root / "media" / "manual.txt").write_text("private")

    def exchange(sender, receiver, action, selector, *args):
        with subprocess.Popen([cli, receiver.root, "receive", "127.0.0.1", "0"], env={"PATH": ""},
                              text=True, stdout=subprocess.PIPE) as listener:
            port = listener.stdout.readline().strip()
            sender.run(action, selector, "127.0.0.1", port, *args)
            assert listener.wait(timeout=10) == 0

    exchange(a, b, "send", b.key, "Direct", "Body", "--file", "manual.txt")
    prior = []
    for observer, peer in [(a, b), (b, a)]:
        contact = view(observer, peer.key)
        assert contact["lastContact"] > 0 and contact["reachable"]
        prior.append(contact["lastContact"])
        # File traffic must leave an expired user status expired.
        stamp = observer.root / "presence" / peer.key
        stamp.write_text(json.dumps({**contact, "status": "busy", "updated": 1000}))
    exchange(b, a, "fetch", b.items()["manual.txt"]["id"])
    for observer, peer, before in [(a, b, prior[0]), (b, a, prior[1])]:
        contact = view(observer, peer.key)
        assert contact["lastContact"] > before and contact["reachable"]
        assert contact["status"] == "unknown" and contact["updated"] == 1000
    print("PASS manual mail and file sessions refresh contact without renewing status", flush=True)


def main(base, cli, stack):
    seed, a, b, c = [Account(base, name, cli, stack) for name in ("seed", "a", "b", "c")]
    for account in (a, b, c):
        seed.run("allow", account.key)
    port = seed.start("bootstrap", "127.0.0.1", "0")
    for account, contacts in ((a, [b, c]), (b, [a]), (c, [a])):
        for peer in contacts:
            account.run("peers", "add", peer.key)
        account.run("configure", "-", stdin=json.dumps({
            "username": account.root.name, "bind": "127.0.0.1",
            "bootstrap": [{"host": "127.0.0.1", "port": port}],
            "httpPort": 0, "smtpPort": 0, "pop3Port": 0
        }))
        account.start()

    assert api(a, "presence")["status"] == "off"
    time.sleep(1.1)  # two polls with announcements off
    assert not view(b, a.key)["reachable"] and not list(a.root.glob("delivery-*.lock"))
    with api(b, "events?types=peer.updated", sse=True) as events:
        assert api(a, "presence", {"status": "available"})["status"] == "available"
        for _ in range(12):
            line = events.readline()
            if line.startswith(b"data: "):
                event = json.loads(line[6:])
                if event["key"] == a.key and event["presence"]["reachable"]:
                    break
        else:
            raise AssertionError("missing peer event")
    presence = view(b, a.key)
    assert presence["status"] == "available" and presence["lastContact"] > 0
    assert presence["capabilities"]["maxFileBytes"] == 2**32
    assert presence["capabilities"]["fileVersions"] == [1]
    assert presence["capabilities"]["maxMailBytes"] == 10 * 1024**2
    for status in ("busy", "away"):
        a.run("presence", status)
        for peer in (b, c):
            wait(lambda: view(peer, a.key)["status"] == status)
    # A busy destination must not lose a final withdrawal. Hold the same
    # per-key lock as a file pull, even across a supervisor restart.
    lock_path = a.root / f"delivery-{b.key}.lock"
    marker = a.root / "presence-out" / b.key
    with lock_path.open("r+") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        a.run("presence", "off")
        wait(lambda: view(c, a.key)["status"] == "unknown")
        assert view(b, a.key)["status"] == "away" and marker.exists()
        a.stop()
        a.start()
        time.sleep(1.1)
        assert view(b, a.key)["status"] == "away"
    wait(lambda: view(b, a.key)["status"] == "unknown" and not marker.exists(), 12)
    # A stale withdrawal must be collected without dialing the peer again.
    before = view(b, a.key)["lastContact"]
    old = a.root / "expired-withdrawal"
    old.touch(mode=0o600)
    os.utime(old, (1, 1))
    old.rename(marker)
    wait(lambda: not marker.exists(), 5)
    assert view(b, a.key)["lastContact"] == before
    print("PASS quiet default, contended withdrawal, restart, acknowledgement and expiry", flush=True)
    # Advance only the recorded observations into the past. No sleep or host
    # clock change is necessary to distinguish observation from current state.
    stamp = b.root / "presence" / a.key
    data = json.loads(stamp.read_bytes())
    stamp.write_text(json.dumps({**data, "lastContact": 1000, "updated": 1000, "status": "busy"}))
    assert view(b, a.key)["status"] == "unknown" and not view(b, a.key)["reachable"]
    print("PASS authenticated presence, SSE, capabilities, status and expiry", flush=True)

    (b.root / "media" / "note").write_text("private")
    with lock_path.open("r+") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        request = json.loads(a.run("introduce", b.key, c.key, "20"))
        time.sleep(1.1)
        assert invitation(b, request["id"]) is None
    wait(lambda: invitation(b, request["id"]) == "pending", 12)
    refused(b, "enqueue", c.key, "forbidden", "not yet", "--file", "note")
    b.run("introductions", "reject", request["id"])
    assert invitation(b, request["id"]) == "rejected"
    assert c.key not in b.run("contacts")
    intro = json.loads(a.run("introduce", b.key, c.key))
    wait(lambda: invitation(b, intro["id"]) == "pending")
    b.run("introductions", "accept", intro["id"])
    assert c.key in b.run("contacts") and b.key not in c.run("contacts")
    b.run("presence", "available")
    message = b.run("enqueue", c.key, "One grant", "Wait for mutual permission", "--file", "note").split()[1]
    b.line("retry " + message)
    assert c.run("inbox") == "" and not c.items() and not (c.root / "presence" / b.key).exists()
    c.run("peers", "delegate", a.key, "on")
    invite = json.loads(a.run("introduce", c.key, b.key))
    wait(lambda: invitation(c, invite["id"]) == "delegated")
    wait(lambda: message in c.run("inbox").splitlines())
    wait(lambda: c.items().get("note", {}).get("receipt", False))
    assert (c.root / "media" / b.key / "note").read_text() == "private"
    c.run("peers", "revoke", b.key)
    a.run("introduce", c.key, b.key, "10")
    time.sleep(2)
    assert b.key not in c.run("contacts")
    assert not view(c, b.key)["reachable"]
    print("PASS signed introductions, rejection, mutual approval, delegation and revocation")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
        manual_contacts(Path(temp).resolve(), Path(sys.argv[1]).resolve(), stack)
        main(Path(temp).resolve(), Path(sys.argv[1]).resolve(), stack)
