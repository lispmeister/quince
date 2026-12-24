"""Live authenticated presence and introductions on a private native seed."""

from contextlib import ExitStack
import http.client
import json
from pathlib import Path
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
    assert not view(b, a.key)["reachable"]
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
    for status in ("busy", "away", "off"):
        a.run("presence", status)
        wait(lambda: view(b, a.key)["status"] == ("unknown" if status == "off" else status))
    # Advance only the recorded observations into the past. No sleep or host
    # clock change is necessary to distinguish observation from current state.
    stamp = b.root / "presence" / a.key
    data = json.loads(stamp.read_bytes())
    stamp.write_text(json.dumps({**data, "lastContact": 1000, "updated": 1000, "status": "busy"}))
    assert view(b, a.key)["status"] == "unknown" and not view(b, a.key)["reachable"]
    print("PASS authenticated presence, SSE, capabilities, status and expiry", flush=True)

    (b.root / "media" / "note").write_text("private")
    request = json.loads(a.run("introduce", b.key, c.key))
    wait(lambda: invitation(b, request["id"]) == "pending")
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
        main(Path(temp).resolve(), Path(sys.argv[1]).resolve(), stack)
