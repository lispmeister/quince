"""Regression cases for manual delivery, restored media and stable download URLs."""

from contextlib import contextmanager, ExitStack
import fcntl
import json
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from transfers import Account, wait

HOST = "127.0.0.1"
NAME = "report.pdf"


def expect(account, status, *args):
    run = subprocess.run([account.cli, account.root, *args], env={"PATH": ""},
                         capture_output=True, text=True, timeout=15)
    assert run.returncode == status, (args[0], run.returncode, run.stderr)
    return run.stdout.strip()


@contextmanager
def child(account, *args):
    with subprocess.Popen([account.cli, account.root, *args], env={"PATH": ""},
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True) as proc:
        try:
            yield proc
        finally:
            if proc.poll() is None:
                proc.terminate()
            proc.wait(timeout=5)


@contextmanager
def listen(account, status=0):
    with child(account, "receive", HOST, "0") as proc:
        port = proc.stdout.readline().strip()
        assert port.isdecimal() and int(port) > 0
        yield port
        assert proc.wait(timeout=10) == status, proc.stderr.read()


@contextmanager
def agent(account):
    with child(account, "agent", "0", "0") as proc:
        account.ports = json.loads(proc.stdout.readline())
        yield


def row(account, message):
    entry, = [item for item in map(json.loads, account.run("transfers", "--all").splitlines())
              if item["message"] == message]
    return entry


def offer(a, b, data, cancel=None):
    (a.root / "media" / NAME).write_bytes(data)
    msg = a.run("enqueue", b.key, "Report", "Attached", "--file", NAME).split()[1]
    ident = row(a, msg)["id"]
    if cancel == "before":
        a.run("transfers", "cancel", ident)
    with listen(b) as port:
        assert a.run("flush", b.key, HOST, port) == "sent " + msg
    if cancel == "after":
        a.run("transfers", "cancel", ident)
    assert row(b, msg)["id"] == ident
    return msg, ident


def detail(account, message):
    item, = json.loads(account.download("api/inbox/" + message, 200))["transfers"]
    return item


def worker_ready(account):
    path = account.root / "delivery.lock"
    if not path.exists():
        return False
    with path.open() as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return True
    return False


def copies(base, a, b, cli, stack):
    first, ident = offer(a, b, b"first version")
    # A busy sender yields without terminating the offer.
    with (a.root / "transfers" / (ident + ".hashes")).open() as lease:
        fcntl.flock(lease, fcntl.LOCK_EX)
        with listen(a, 1) as port:
            expect(b, 1, "fetch", ident, HOST, port)
        assert row(b, first)["state"] == "interrupted"
    with listen(a) as port, child(b, "worker", a.key, HOST, port) as worker:
        wait(lambda: worker_ready(b))
        b.run("fetch", ident, HOST, port)
        assert worker.poll() is None
    with agent(b):
        saved = detail(b, first)["path"]
        assert b.download(saved, 200) == b"first version"

    # No live client during backup. A new inode needs explicit revalidation.
    restored = base / "restored"
    shutil.copytree(b.root, restored)
    copy = Account(base, "restored", cli, stack)
    assert copy.key == b.key
    # A pre-upgrade checkpoint has no senderCancelled field.
    history = restored / "transfers" / (ident + ".meta")
    record = json.loads(history.read_bytes())
    del record["item"]["senderCancelled"]
    history.write_text(json.dumps(record))
    with agent(copy):
        copy.download(saved, 404)
        assert not detail(copy, first)["path"]
    # Fill all but 13 bytes of quota with synthetic pending reservations.
    # The copied 13-byte attachment must count even before revalidation.
    for index in range(4):
        key = f"{index:032x}"
        record["item"].update(state="pending", verified=0, receipt=False, path="")
        record["item"]["offer"].update(id=key, size=2**32 - (13 if index == 0 else 0))
        record["bits"] = "0" * 4096
        reservation = restored / "transfers" / (key + ".meta")
        reservation.write_text(json.dumps(record))
        reservation.chmod(0o600)
    (restored / "media" / NAME).write_bytes(b"x")
    expect(copy, 1, "stage", a.key, NAME)
    report = json.loads(copy.run("transfers", "restore"))
    assert report == {"verified": 1, "missing": 0, "invalid": 0, "rejected": []}, report
    with agent(copy):
        assert copy.download(saved, 200) == b"first version"
    expect(copy, 1, "stage", a.key, NAME)
    (copy.root / saved).write_bytes(b"other version")
    bad = json.loads(expect(copy, 1, "transfers", "restore"))
    assert bad["invalid"] == 1 and bad["rejected"] == [ident], bad
    with agent(copy):
        copy.download(saved, 404)
        assert not detail(copy, first)["path"]

    (copy.root / saved).unlink()
    assert copy.run("stage", a.key, NAME)

    (b.root / saved).rename(base / "archived.pdf")
    second, ident = offer(a, b, b"other version")
    with listen(a) as port:
        b.run("fetch", ident, HOST, port)
    report = json.loads(b.run("transfers", "restore"))
    assert report["verified"] == report["missing"] == 1, report
    with agent(b):
        assert not detail(b, first)["path"] and not row(b, first)["path"]
        b.download(saved, 404)
        new = detail(b, second)["path"]
        assert new and new != saved and b.download(new, 200) == b"other version"
    print("PASS busy sender, idle mail worker, backup verification and stable attachment URLs")


def cancellations(a, b):
    for when in ("before", "after"):
        msg, ident = offer(a, b, b"cancel " + when.encode(), cancel=when)
        with listen(a, 1) as port:
            expect(b, 1, "fetch", ident, HOST, port)
        item = row(b, msg)
        assert item["state"] == "cancelled" and item["senderCancelled"], item
        assert not (b.root / "transfers" / (ident + ".hashes")).exists()
        assert msg in b.run("inbox").splitlines()
        expect(b, 1, "transfers", "resume", ident)
    print("PASS sender cancellation before and after mail delivery retires automatic work")


def self_and_status(a, b):
    a.run("allow", a.key)
    with listen(a) as port:
        sent = a.run("send", a.key, HOST, port, "Notes", "Hello").split()[1]
    assert sent in a.run("inbox").splitlines()
    before = a.run("transfers", "--all")
    expect(a, 1, "enqueue", a.key, "Notes", "Hello", "--file", NAME)
    expect(a, 1, "stage", a.key, NAME)
    assert not a.run("queue") and a.run("transfers", "--all") == before

    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as silent:
        silent.bind((HOST, 0))
        job = expect(a, 75, "send", b.key, HOST, str(silent.getsockname()[1]), "Timeout", "Hello").split()[1]
    pending = json.loads(a.run("queue", "status", job))
    assert pending["attempts"] == 1 and pending["reason"] == "connection timed out", pending
    with agent(a):
        assert json.loads(a.download("api/queue/" + job, 200)) == pending
    a.run("queue", "retry", job)
    assert not json.loads(a.run("queue", "status", job))["reason"]
    b.run("disallow", a.key)
    with listen(b, 1) as port:
        expect(a, 75, "flush", b.key, HOST, port)
    pending = json.loads(a.run("queue", "--all"))
    assert pending["attempts"] == 2 and pending["reason"] == "connection rejected", pending
    print("PASS self-mail, self-offer rejection and durable queue reasons")


if __name__ == "__main__":
    cli = Path(sys.argv[1]).resolve()
    with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
        base = Path(temp).resolve()
        a, b = [Account(base, name, cli, stack) for name in ("alice", "bob")]
        a.run("allow", b.key)
        b.run("allow", a.key)
        copies(base, a, b, cli, stack)
        cancellations(a, b)
        self_and_status(a, b)
