"""Exercise ordinary Python mail clients and the native HTTP/CLI queue."""

import argparse
from contextlib import ExitStack, closing
from email import policy
from email.message import EmailMessage
from email.parser import BytesParser
import fcntl
import http.client
import json
import os
from pathlib import Path
import poplib
import signal
import smtplib
import socket
import subprocess
import sys
import tempfile
import time
from urllib.parse import urlencode

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "app"))
from transfers import Account, wait

HOST = "127.0.0.1"


class Client(Account):
    def __init__(self, base, name, cli, stack):
        super().__init__(base, name, cli, stack)
        self.token = self.run("token")
        self.headers = {"Authorization": "Bearer " + self.token}

    def local(self):
        self.process = subprocess.Popen([self.cli, self.root, "agent", "0", "0"],
                                        stdout=subprocess.PIPE, env={"PATH": ""})
        self.ports = json.loads(self.process.stdout.readline())

    def connection(self):
        return http.client.HTTPConnection(HOST, self.ports["http_port"], timeout=25)

    def api(self, path, status=200, *, post=False, body=None, authorized=True):
        headers = self.headers.copy() if authorized else {}
        if body is not None:
            headers["Content-Type"] = "application/json"
        with closing(self.connection()) as conn:
            conn.request("POST" if post else "GET", "/api/" + path,
                         json.dumps(body) if body is not None else None, headers)
            reply = conn.getresponse()
            raw = reply.read()
            assert reply.status == status, (path, status, reply.status, raw[:200])
            return json.loads(raw)

    def reject(self, *args, status=1):
        p = subprocess.run([self.cli, self.root, *args], env={"PATH": ""},
                           capture_output=True, timeout=5)
        assert p.returncode == status, (args, p.returncode, p.stderr)

    def pop(self):
        client = poplib.POP3(HOST, self.ports["pop_port"], timeout=10)
        assert "UIDL" in client.capa()
        client.user(self.root.name)
        client.pass_(self.token)
        return client


class Events:
    def __init__(self, client, kinds, last=None):
        self.conn = client.connection()
        headers = client.headers.copy()
        if last is not None:
            headers["Last-Event-ID"] = str(last)
        self.conn.request("GET", "/api/events?" + urlencode({"types": kinds}), headers=headers)
        self.response = self.conn.getresponse()
        assert self.response.status == 200

    def close(self):
        self.response.close()
        self.conn.close()

    def next(self, kind, expected=None):
        fields = {}
        while True:
            line = self.response.readline(32768)
            assert line, ("unexpected EOF", kind, fields)
            if line == b"\n" and fields:
                break
            if line.startswith(b":") or line == b"\n":
                continue
            key, value = line.decode().rstrip().split(": ", 1)
            fields[key] = value
        assert fields["event"] == kind, (kind, fields)
        self.cursor = int(fields["id"])
        data = json.loads(fields["data"])
        if expected is not None:
            assert data["id"] == expected, (expected, fields)
        return data


def interrupted_selections(base, cli, stack):
    a, b = [Client(base, name, cli, stack) for name in ("batches", "staging-peer")]
    a.run("allow", b.key)
    media = a.root / "media"
    staged = a.root / "staged"
    files = a.root / "transfers"
    (media / "saved.txt").write_bytes(b"keep this unsubmitted grant")
    (media / "first").write_bytes(b"first")
    (media / "second").write_bytes(b"second")
    with (media / "large").open("wb") as stream:
        stream.truncate(128 * 1024 * 1024)
    saved = staged / a.run("stage", b.key, "saved.txt")
    preserved = json.loads(saved.read_bytes())["transfers"][0]
    own = files / (preserved + ".part")
    for mode in ("stage", "enqueue", "api/stage", "api/send"):
        conn = None
        if mode.startswith("api/"):
            a.local()
            proc = a.process
            conn = a.connection()
            conn.request("POST", "/" + mode, json.dumps({"to": b.key, "files": ["first", "large"]}),
                         {**a.headers, "Content-Type": "application/json"})
        else:
            args = ["stage", b.key, "first", "large"] if mode == "stage" else [
                "enqueue", b.key, "subject", "body", "--file", "first", "--file", "large"
            ]
            proc = subprocess.Popen([cli, a.root, *args], env={"PATH": ""}, stdout=subprocess.PIPE)
        try:
            def copying():
                assert proc.poll() is None, (mode, "stage ended too soon")
                marker = next(staged.glob("*.pending"), None)
                if marker is not None:
                    ids = json.loads(marker.read_bytes())["transfers"]
                    if (files / (ids[0] + ".meta")).exists() and (files / "snapshot").exists():
                        return marker, ids
                return None

            marker, ids = wait(copying, 15)
            # Pause the whole process while the polling thread has no
            # account lock. Only the live snapshot lock should be held.
            account = os.open(a.root, os.O_RDONLY)
            try:
                fcntl.flock(account, fcntl.LOCK_EX)
                proc.send_signal(signal.SIGSTOP)
                assert os.WIFSTOPPED(os.waitpid(proc.pid, os.WUNTRACED)[1])
            finally:
                os.close(account)
            # A second reader and competing selection must leave the live one intact.
            a.run("transfers")
            a.reject("stage", b.key, "first")
            assert marker.is_file() and (files / (ids[0] + ".part")).is_file()
            assert (files / "snapshot").is_file()
        finally:
            proc.kill()
            proc.wait(timeout=5)
            if conn:
                conn.close()

        # Also exercise a later death between the second rename and
        # publishing its checkpoint, when the .meta file is still absent.
        torn = mode == "api/send"
        if torn:
            (files / "snapshot").rename(files / (ids[1] + ".part"))
            (files / (ids[1] + ".hashes")).touch(mode=0o600)
        if mode.startswith("api/"):
            a.local()
            wait(lambda: not marker.exists())
            a.stop()
        else:
            a.run("transfers")
        assert not marker.exists() and not (files / "snapshot").exists()
        assert not any((files / (item + ".part")).exists() for item in ids)
        assert not any((files / (item + ".hashes")).exists() for item in ids)
        assert not a.run("queue") and saved.exists() and own.exists()

    # Allow cleanup of the first expired snapshot. Fail the second unlink by
    # making it non-private, then recover in another process after repair.
    expired = staged / a.run("stage", b.key, "first", "second")
    grant = json.loads(expired.read_bytes())
    expired.write_text(json.dumps({**grant, "expires": 0}))
    first, second = [files / (ident + ".part") for ident in grant["transfers"]]
    second.chmod(0o644)
    a.run("transfers")
    assert expired.exists() and not first.exists() and second.exists()
    second.chmod(0o600)
    a.local()
    wait(lambda: not expired.exists())
    assert not second.exists() and saved.exists() and own.exists()
    a.stop()
    print("PASS death during CLI/HTTP stage and send, live selection exclusion, interrupted expiry", flush=True)


def grant_handoff(base, cli, stack):
    a, b = [Client(base, name, cli, stack) for name in ("staging", "recipient")]
    a.run("allow", b.key)
    a.run("configure", "-", stdin=json.dumps({
        "username": "staging", "bind": HOST, "httpPort": 0, "smtpPort": 0, "pop3Port": 0
    }))
    (a.root / "media" / "note").write_bytes(b"keep the snapshot")
    msg = a.run("stage", b.key, "note")
    marker = a.root / "staged" / msg
    inode = marker.stat().st_ino
    saved = marker.read_bytes()
    transfer, = json.loads(saved)["transfers"]
    snapshot = a.root / "transfers" / (transfer + ".part")
    queue = a.root / "queue" / (msg + ".msg")
    mime = ("X-Quince-Stage: " + msg + "\r\nSubject: Durable grant\r\n\r\nquince:/media/note\r\n"
            + ("x" * 800 + "\r\n") * 60).encode()

    def start(limited=False):
        command = [cli, a.root, "run"]
        if limited:
            # Limit only this process tree. A queue data write is larger
            # than the limit. The kernel stops or rejects it before publish.
            command = [sys.executable, "-c",
                       "import os, resource, sys; resource.setrlimit(resource.RLIMIT_CORE, (0,0)); "
                       "resource.setrlimit(resource.RLIMIT_FSIZE, (8192,8192)); "
                       "os.execv(sys.argv[1], sys.argv[1:])", *command]
        a.process = subprocess.Popen(command, env={"PATH": ""}, stdout=subprocess.PIPE)
        a.ports = json.loads(a.process.stdout.readline())

    def submit():
        with closing(smtplib.SMTP(HOST, a.ports["smtp_port"], timeout=10)) as client:
            client.login("staging", a.token)
            try:
                client.sendmail("staging@local.test", "user@" + b.key + ".quincemail.com", mime)
            except smtplib.SMTPDataError as failure:
                return failure.smtp_code
            except smtplib.SMTPServerDisconnected:
                return None
            return 250

    # Pin the original inode to distinguish keeping the grant in place
    # from trying to recreate it on a best-effort basis after failure.
    with marker.open("rb"):
        start(limited=True)
        assert submit() in (451, None)
        a.stop()
        assert marker.stat().st_ino == inode and marker.read_bytes() == saved
    assert snapshot.exists() and not queue.exists()
    start()
    assert submit() == 250 and queue.exists() and not marker.exists()
    accepted = queue.read_bytes()
    # A direct submission may also die after queue acceptance and
    # before removing its batch intent.
    intent = marker.with_suffix(".pending")
    intent.write_text(json.dumps({**json.loads(saved), "expires": 0}))
    intent.chmod(0o600)
    a.run("transfers")
    assert not intent.exists() and snapshot.exists() and queue.read_bytes() == accepted
    # Simulate death immediately after durable acceptance and before
    # forgetting the grant, including a retry after the original expires.
    for folder in ("queue", "sent", "cancelled"):
        if folder != "queue":
            queue = queue.rename(a.root / folder / queue.name)
        marker.write_bytes(saved)
        marker.chmod(0o600)
        assert submit() == 550
        marker.write_text(json.dumps({**json.loads(saved), "expires": 0}))
        a.run("transfers")
        assert not marker.exists() and snapshot.exists()
        assert queue.read_bytes() == accepted
        assert len(list((a.root / "queue").glob("*.msg"))) == (1 if folder == "queue" else 0)
    a.stop()
    print("PASS queue write failure, grant retry and replay rejection for queued, sent and cancelled IDs", flush=True)


def queue_actions(base, cli, stack):
    a, b = [Client(base, name, cli, stack) for name in ("local", "remote")]
    a.run("allow", b.key)
    file = a.root / "media" / "report.txt"
    file.write_text("a file to be cancelled", encoding="utf-8")
    a.local()
    for invalid in ("types=message.sent&types=peer.updated", "types=message.sent%2", "types=bad.kind"):
        a.api("events?" + invalid, 400)
    kinds = "message.queued,queue.updated,message.cancelled"
    with closing(Events(a, kinds)) as events:
        first = a.run("enqueue", b.key, "cancel", "body", "--file", file.name).split()[1]
        events.next("message.queued", first)
        origin = events.cursor
        part = a.root / "transfers" / (a.items()[file.name]["id"] + ".part")
        assert part.is_file()
        route = "queue/" + first
        raw = a.root / "queue" / (first + ".msg")
        before = raw.read_bytes()
        assert not a.api(route)["inFlight"]
        assert a.run("queue", "retry", first) == "queued " + first
        assert events.next("queue.updated", first)["next_ms"] == 0
        assert raw.read_bytes()[80:] == before[80:]
        a.run("disallow", b.key)
        assert events.next("queue.updated", first)["reason"] == "blocked"
        a.api(route + "/retry", 409, post=True)
        a.run("allow", b.key)
        assert not events.next("queue.updated", first)["reason"]
        assert a.api(route + "/retry", 202, post=True)["id"] == first
        a.api(route + "/cancel", 401, post=True, authorized=False)
        second = a.api("send", 202, post=True, body={"to": b.key, "body": "bulk"})["id"]
        events.next("message.queued", second)
        a.reject("queue", "clear", status=2)
        a.reject("queue", "clear", "--yes", status=2)
        for bad in [None, {}, {"confirm": False}, {"confirm": "yes"}, {"confirm": True, "to": b.key}]:
            a.api("queue/clear", 400, post=True, body=bad)
        assert set(a.run("queue").splitlines()) == {first, second}

        # Simulate another worker holding exactly this job over a long
        # transport operation. Controls and other jobs must still respond.
        with raw.open("rb") as held:
            fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
            assert a.api(route)["inFlight"]
            for action in ["cancel", "retry"]:
                a.api(route + "/" + action, 409, post=True)
                a.reject("queue", action, first)
            report = a.api("queue/clear", post=True, body={"confirm": True})
            assert report == {"cancelled": [second], "skipped": [first]}, report
        events.next("message.cancelled", second)
        assert a.api(route + "/cancel", post=True)["cancelled"]
        events.next("message.cancelled", first)
        assert a.api(route) == {"id": first, "state": "cancelled"}
        assert json.loads(a.run("queue", "status", first)) == a.api(route)
        a.api("queue/missing", 404)
        assert not raw.exists() and not part.exists() and not a.run("queue")
        assert (a.root / "cancelled" / raw.name).stat().st_size == 0
        assert a.items()[file.name]["state"] == "cancelled"
        with closing(Events(a, "message.cancelled", origin)) as replay:
            replay.next("message.cancelled", second)
            replay.next("message.cancelled", first)

    # Real worker, no external peer. Receipt of a UDP packet proves the
    # delivery started. Killing the worker releases its claim automatically.
    third = a.run("enqueue", b.key, "flight", "body").split()[1]
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receiver:
        receiver.bind((HOST, 0))
        receiver.settimeout(8)
        worker = subprocess.Popen([cli, a.root, "worker", b.key, HOST, str(receiver.getsockname()[1])],
                                  stdout=subprocess.PIPE, env={"PATH": ""})
        try:
            receiver.recvfrom(65536)
            assert a.api("queue/" + third)["inFlight"]
            a.api("queue/" + third + "/cancel", 409, post=True)
        finally:
            worker.terminate()
            worker.wait(timeout=5)
    assert a.run("queue", "cancel", third) == "cancelled " + third
    assert not a.run("queue")

    # Fill the replay ring, then require a fresh cursor and state refresh.
    ids = {a.api("send", 202, post=True, body={"to": b.key, "body": str(n)})["id"] for n in range(130)}
    assert len(ids) == 130
    with closing(Events(a, kinds, origin)) as expired:
        assert expired.next("reconnect-hint")["refresh"]
        cursor = expired.cursor
        assert {job["id"] for job in a.api("queue")["messages"]} == ids
    report = json.loads(a.run("queue", "clear", "--confirm"))
    assert set(report["cancelled"]) == ids and not report["skipped"]
    a.stop()

    # Simulate death immediately after durable retirement, before releasing
    # a snapshot and replacing the cancelled MIME with its empty receipt.
    interrupted = a.run("enqueue", b.key, "restart", "body", "--file", file.name).split()[1]
    item = json.loads(a.run("transfers"))
    saved = a.root / "transfers" / (item["id"] + ".part")
    retired = a.root / "cancelled" / (interrupted + ".msg")
    (a.root / "queue" / retired.name).rename(retired)
    a.local()
    wait(lambda: not saved.exists() and retired.stat().st_size == 0)
    with closing(Events(a, kinds, cursor)) as resumed:
        assert resumed.next("reconnect-hint")["refresh"]
        assert resumed.cursor != cursor
        assert not a.api("queue")["messages"]
        fresh = a.run("enqueue", b.key, "restarted", "body").split()[1]
        resumed.next("message.queued", fresh)
        a.run("queue", "cancel", fresh)
        resumed.next("message.cancelled", fresh)
    print("PASS queue, in-flight exclusion, release after death, retry, SSE replay and reconciliation", flush=True)


def retrieve(pop, account, n, message):
    raw = account.download("api/inbox/" + message + "/raw", 200)
    cli = subprocess.check_output([account.cli, account.root, "read", message], env={"PATH": ""})
    reply, lines, count = pop.retr(n)
    data = b"\r\n".join(lines) + b"\r\n"
    assert reply.startswith(b"+OK") and count == len(raw) and data == raw == cli
    assert b"X-Quince-Signature: " in raw and raw.endswith(b"\r\n")
    assert int(pop.list(n).split()[2]) == len(raw)
    return BytesParser(policy=policy.default).parsebytes(raw)


def http_progress(base, cli, stack):
    a, b = [Client(base, name, cli, stack) for name in ("upload", "destination")]
    a.run("allow", b.key)
    a.local()
    body = json.dumps({"to": b.key, "body": "progress" * 20000}).encode()
    with closing(a.connection()) as idle, closing(a.connection()) as slow:
        for conn in [idle, slow]:
            conn.putrequest("POST", "/api/send")
            conn.putheader("Authorization", a.headers["Authorization"])
            conn.putheader("Content-Type", "application/json")
            conn.putheader("Content-Length", str(len(body)))
            conn.endheaders(body[:1000])
        # Both sockets outlive the 15 s idle deadline. Only one keeps making
        # progress. The partial idle request must never enter the queue.
        time.sleep(8)
        slow.send(body[1000:80000])
        assert not a.api("queue")["messages"]
        time.sleep(8)
        slow.send(body[80000:])
        response = slow.getresponse()
        assert response.status == 202
        queued = json.loads(response.read())
        idle.sock.settimeout(3)
        assert idle.sock.recv(1) == b""
        assert a.run("queue") == queued["id"]
    a.stop()
    print("PASS HTTP submission with progress across the idle deadline and stalled connection cleanup", flush=True)


def search_cases(a, b):
    def submit(mime):
        with closing(Events(b, "message.received")) as received:
            with smtplib.SMTP(HOST, a.ports["smtp_port"], timeout=30) as smtp:
                smtp.login(a.root.name, a.token)
                assert smtp.sendmail("alice@local.test", "bob@" + b.key + ".quincemail.com", mime) == {}
            return received.next("message.received")["id"]

    def search(account, **filters):
        query = urlencode(filters)
        page = account.api("inbox?" + query)
        assert json.loads(account.run("search", query)) == page
        return {item["id"] for item in page["messages"]}

    ancestors = ["<topic=abc@example.net>", "<parent@example.net>"]
    original = submit(("References: " + " ".join(ancestors) + "\r\n\r\nPlease reply\r\n").encode())
    detail = b.api("inbox/" + original)
    assert detail["references"] == ancestors
    parent = detail["messageId"]
    for ancestor in ancestors:
        assert search(b, thread=ancestor) == {original}

    def reply(in_reply_to, expected, **options):
        result = b.api("send", 202, post=True, body={
            "to": a.key, "body": "Reply", "inReplyTo": in_reply_to, **options
        })
        ident = result["id"]
        wait(lambda: ident in a.run("inbox").splitlines())
        parsed = a.api("inbox/" + ident)
        assert parsed["inReplyTo"] == in_reply_to and parsed["references"] == expected
        return ident

    inherited = reply(parent, [*ancestors, parent])
    empty = reply(parent, [parent], references=[])
    custom = "<custom+ref@example.net>"
    explicit = reply(parent, [custom, parent], references=[custom])
    assert search(a, thread=parent) == {inherited, empty, explicit}
    assert search(a, thread=custom) == {explicit}
    for ancestor in ancestors:
        direct = reply(ancestor, [ancestor])
        assert search(a, thread=ancestor) == {inherited, direct}
    print("PASS external SMTP references, thread search and omitted, empty and populated reply chains", flush=True)

    # This fits the signed mail limit but its JSON-escaped text alone exceeds
    # 12 MiB. Keep the index inode open to detect replacement on warm reads.
    large = submit(b"Subject: table\r\n\r\n" + (b"id" + b"\t" * 126 + b"\r\n") * 53300)
    assert b.run("reindex") == "Indexed 2 messages."
    index = b.root / "index" / (large + ".idx")
    with index.open("rb") as cached:
        assert search(b, q="id") == {large}
        assert search(b, q="please") == {original}
        assert os.path.samestat(os.fstat(cached.fileno()), index.stat())
    print("PASS mixed SMTP mailbox reindex and warm search of tab-separated text", flush=True)


def mail_clients(base, cli, stack):
    seed, a, b = [Client(base, name, cli, stack) for name in ("seed", "alice", "bob")]
    for account in (a, b):
        seed.run("allow", account.key)
    port = seed.start("bootstrap", HOST, "0")
    for account, peer in [(a, b), (b, a)]:
        account.run("allow", peer.key)
        account.run("configure", "-", stdin=json.dumps({
            "username": account.root.name, "bind": HOST,
            "bootstrap": [{"host": HOST, "port": port}],
            "httpPort": 0, "smtpPort": 0, "pop3Port": 0
        }))
    a.start()
    sender = "alice@" + a.key + ".quincemail.com"
    recipient = "bob@" + b.key + ".quincemail.com"
    binary = bytes(range(256)) * 300
    text = "Café 東京\n.\n..dots\n" + "Some long mail ✉\n" * 2048
    inline = EmailMessage(policy=policy.SMTP)
    inline["From"], inline["To"], inline["Subject"] = sender, recipient, "Résumé ✉"
    inline.set_content(text, cte="8bit")
    inline.add_attachment(binary, maintype="application", subtype="octet-stream", filename="inline.bin")
    continued = "Béatrice-2026-Project-Résumé-(draft).longer-montréal-filename-2026.txt"
    inline.add_attachment("hidden-file-bytes", subtype="plain", disposition="inline", filename=continued)
    assert b"filename*1*=" in inline.as_bytes()
    with closing(Events(a, "message.queued,message.sent")) as sent:
        with smtplib.SMTP(HOST, a.ports["smtp_port"], timeout=10) as smtp:
            smtp.ehlo()
            assert smtp.has_extn("8bitmime") and smtp.has_extn("size")
            smtp.login("alice", a.token)
            assert smtp.send_message(inline, mail_options=("BODY=8BITMIME",)) == {}
        first = sent.next("message.queued")["id"]
        a.line("retry " + first)
        assert a.api("queue/" + first)["attempts"] > 0
        b.start()
        sent.next("message.sent", first)
        wait(lambda: first in b.run("inbox").splitlines())

        media = a.root / "media" / "outside.bin"
        media.write_bytes(binary)
        second = a.run("stage", b.key, media.name)
        offer = EmailMessage(policy=policy.SMTP)
        offer["From"], offer["To"], offer["Subject"] = sender, recipient, "Separate bytes"
        offer["X-Quince-Stage"] = second
        offer.set_content("See file\n.\nquince:/media/outside.bin\n", cte="7bit")
        with smtplib.SMTP(HOST, a.ports["smtp_port"], timeout=10) as smtp:
            smtp.login("alice", a.token)
            assert smtp.send_message(offer) == {}
        sent.next("message.queued", second)
        sent.next("message.sent", second)
    wait(lambda: b.items().get(media.name, {}).get("receipt"))
    assert b.download(b.items()[media.name]["path"], 200) == binary
    assert not a.run("queue")
    for ident in [first, second]:
        assert a.api("queue/" + ident) == {"id": ident, "state": "sent"}
    with closing(b.pop()) as pop:
        pop.noop()
        assert pop.stat()[0] == 2
        numbers = {row.split()[1].decode(): int(row.split()[0]) for row in pop.uidl()[1]}
        assert set(numbers) == {first, second}
        msg = retrieve(pop, b, numbers[first], first)
        assert str(msg["Subject"]) == "Résumé ✉"
        assert msg.get_body().get_content().replace("\r\n", "\n") == text
        attachment, named = msg.iter_attachments()
        assert attachment.get_payload(decode=True) == binary
        assert named.get_filename() == continued and named.get_content().strip() == "hidden-file-bytes"
        parsed = b.api("inbox/" + first)
        assert [p["name"] for p in parsed["attachments"]] == ["inline.bin", continued]
        assert "hidden-file-bytes" not in parsed["text"]
        assert b.api("inbox?q=hidden-file-bytes")["total"] == 0
        outside = retrieve(pop, b, numbers[second], second)
        assert "X-Quince-Stage" not in outside
        assert any(p.get_content_type() == "application/vnd.quince.files+json" for p in outside.walk())
        pop.dele(numbers[first])
        assert pop.stat()[0] == 1
        assert pop.uidl(numbers[second]).endswith(second.encode())
        pop.rset()
        assert pop.stat()[0] == 2
        pop.dele(numbers[first])
        # Drop the connection without QUIT. The mark must not be committed.
    assert set(b.run("inbox").splitlines()) == {first, second}
    b.stop()
    b.start()
    with closing(Events(b, "message.deleted")) as deleted:
        with closing(b.pop()) as pop:
            retrieve(pop, b, numbers[first], first)
            pop.dele(numbers[first])
            pop.quit()
        deleted.next("message.deleted", first)
        assert b.run("inbox") == second
        b.run("remove", second)
        deleted.next("message.deleted", second)
    print("PASS ordinary SMTP and POP3, Unicode, dot lines, both file modes, raw byte equality, restart and deletion")
    search_cases(a, b)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cli", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
        root = Path(temp).resolve()
        interrupted_selections(root, args.cli.resolve(), stack)
        grant_handoff(root, args.cli.resolve(), stack)
        queue_actions(root, args.cli.resolve(), stack)
        http_progress(root, args.cli.resolve(), stack)
        mail_clients(root, args.cli.resolve(), stack)
