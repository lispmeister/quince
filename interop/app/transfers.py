"""Restart two native services in the middle of a private transfer."""

import argparse
import hashlib
import http.client
import json
import os
from pathlib import Path
import resource
import signal
import subprocess
import sys
import tempfile
import threading
import time
from contextlib import ExitStack


def wait(check, timeout=30):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if result := check():
            return result
        time.sleep(0.04)
    raise AssertionError(f"timeout waiting for {check}")


class Account:
    def __init__(self, base, name, cli, stack):
        self.cli = cli
        self.root = base / name
        self.process = None
        self.key = self.run("init")
        stack.callback(self.stop)

    def run(self, *args, stdin=None):
        p = subprocess.run([self.cli, self.root, *args], input=stdin, env={"PATH": ""},
                           capture_output=True, text=True, timeout=90)
        assert not p.returncode, (args[0], p.stderr)
        return p.stdout.strip()

    def start(self, *args):
        self.process = subprocess.Popen([self.cli, self.root, *(args or ["run"])], env={"PATH": ""},
                                        text=True, stdout=subprocess.PIPE)
        self.lines = []
        threading.Thread(target=lambda p, lines: lines.extend(line.strip() for line in p.stdout),
                         args=(self.process, self.lines), daemon=True).start()
        if args:
            return int(self.line("bootstrap ").split()[1])
        self.ports = json.loads(self.line("{"))
        self.line("registered ")

    def line(self, prefix):
        def read():
            assert self.process.poll() is None, (self.root.name, self.lines)
            return next((s for s in self.lines if s.startswith(prefix)), None)
        return wait(read)

    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.terminate()
            self.process.wait(timeout=55)

    def crash(self):
        # Workers use independent process groups. Kill the complete service
        # including the controller while records are still in flight.
        pid = self.process.pid
        os.kill(pid, signal.SIGSTOP)
        try:
            children = subprocess.check_output(["ps", "-axo", "pid=,ppid="], text=True)
            for line in children.splitlines():
                child, parent = map(int, line.split())
                if parent == pid:
                    os.kill(child, signal.SIGKILL)
        finally:
            self.process.kill()
            self.process.wait(timeout=3)

    def items(self):
        return {f["name"]: f for f in map(json.loads, self.run("transfers", "--all").splitlines())}

    def download(self, path, status, *, byte_range=None, authorized=True):
        conn = http.client.HTTPConnection("127.0.0.1", self.ports["http_port"], timeout=10)
        try:
            headers = {"Authorization": "Bearer " + self.run("token")} if authorized else {}
            if byte_range:
                headers["Range"] = byte_range
            conn.request("GET", "/" + path, headers=headers)
            response = conn.getresponse()
            assert response.status == status, (path, status, response.status)
            return response.read()
        finally:
            conn.close()


def exercise(base, cli, size, stack, require_concurrent):
    seed, a, b = [Account(base, name, cli, stack) for name in ("seed", "alice", "bob")]
    for account in (a, b):
        seed.run("allow", account.key)
    port = seed.start("bootstrap", "127.0.0.1", "0")
    for account, peer in [(a, b), (b, a)]:
        account.run("allow", peer.key)
        account.run("configure", "-", stdin=json.dumps({
            "username": account.root.name, "bind": "127.0.0.1",
            "bootstrap": [{"host": "127.0.0.1", "port": port}],
            "httpPort": 0, "smtpPort": 0, "pop3Port": 0
        }))
        account.start()

    media = a.root / "media"
    block = bytes(range(256)) * 4096
    name = "report.pdf"
    expected = hashlib.sha256()
    with (media / name).open("wb") as stream:
        for i in range(size):
            data = i.to_bytes(4, "little") + block[4:]
            stream.write(data)
            expected.update(data)
    (media / "empty").touch()
    (media / "memo.txt").write_bytes(b"ten letters plus more")
    start = time.monotonic()
    message = a.run("enqueue", b.key, "Report", "Read the report", "--file", "quince:/media/" + name,
                    "--file", "empty", "--file", "memo.txt").split()[1]
    (media / name).write_bytes(b"replacement")
    wait(lambda: message in b.run("inbox").splitlines())
    item = wait(lambda: b.items().get(name))
    assert item["message"] == message and not item["outgoing"]
    ident = item["id"]
    target = b.root / "media" / a.key / name
    route = f"media/{a.key}/{name}"
    b.download(route, 401, authorized=False)
    b.download(route, 404)
    assert not target.exists()
    signed = (b.root / "inbox" / (message + ".msg")).read_bytes()
    assert b"quince:/media/report.pdf" in signed and len(signed) < 1024 * 1024
    try:
        first = wait(lambda: (n if (n := b.items()[name]["verified"]) >= size * 1024**2 // 3 else None), 150)
    except AssertionError as error:
        raise AssertionError(("checkpoint timeout", b.items().get(name), a.lines[-5:], b.lines[-5:])) from error
    b.crash()
    a.crash()
    interrupted = b.items()[name]
    assert interrupted["state"] == "interrupted", interrupted
    checkpoint = interrupted["verified"]
    assert 0 < first <= checkpoint < size * 1024**2, checkpoint
    print(f"interrupted at {checkpoint} verified bytes in {time.monotonic() - start:.2f}s", flush=True)
    b.run("disallow", a.key)
    sender_checkpoint = a.items()[name]["verified"]
    a.start()
    sender = a.items()[name]
    assert sender["state"] == "interrupted" and sender["verified"] == sender_checkpoint, sender
    b.start()
    assert b.items()[name]["state"] == "blocked"
    time.sleep(0.5)
    assert b.items()[name]["verified"] == checkpoint and not target.exists()
    b.run("allow", a.key)
    b.run("transfers", "resume", ident)
    wait(lambda: b.items()[name]["verified"] > checkpoint)
    assert b.items()[name]["state"] != "complete"
    follow = a.run("enqueue", b.key, "Following up", "Another message").split()[1]
    reverse = b.run("enqueue", a.key, "Reply", "Got it").split()[1]
    wait(lambda: follow in b.run("inbox").splitlines())
    concurrent = b.items()[name]["verified"]
    try:
        wait(lambda: reverse in a.run("inbox").splitlines())
    except AssertionError as error:
        raise AssertionError((a.lines, b.lines, b.run("queue", "--all"), b.items()[name])) from error
    reverse_at = b.items()[name]["verified"]
    if require_concurrent or size >= 512:
        assert checkpoint < concurrent < size * 1024**2, concurrent
        assert checkpoint < reverse_at < size * 1024**2, reverse_at
    wait(lambda: len(b.items()) == 3 and all(i["receipt"] for i in b.items().values()), 300)
    assert all(i["receipt"] for i in a.items().values())
    assert b.items()[name]["id"] == ident and b.items()[name]["verified"] == size * 1024**2
    assert signed == (b.root / "inbox" / (message + ".msg")).read_bytes()
    assert sorted(b.run("inbox").splitlines()) == sorted([message, follow])
    assert not a.run("queue") and not b.run("queue")
    assert not (a.root / "transfers" / (ident + ".part")).exists()
    assert b.download(route, 206, byte_range="bytes=0-9") == b"\0\0\0\0" + block[4:10]
    assert b.download(f"media/{a.key}/memo.txt", 200) == b"ten letters plus more"
    assert b.download(f"media/{a.key}/empty", 200) == b""
    with target.open("rb") as stream:
        digest = hashlib.sha256()
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
        assert digest.digest() == expected.digest()
    print(f"PASS {size} MiB sha256={expected.hexdigest()} concurrent mail at {concurrent}/{reverse_at} bytes, "
          f"{time.monotonic() - start:.2f}s including restart, {b.lines.count('route direct')} new direct sessions")


if __name__ == "__main__":
    # An exec from a build shell can inherit earlier child peaks (e.g.
    # the compiler). Measure only processes spawned by this exercise.
    if resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss:
        sys.exit(subprocess.call([sys.executable, "-I", "-B", *sys.argv]))
    parser = argparse.ArgumentParser()
    parser.add_argument("cli", type=Path)
    parser.add_argument("--mib", type=int, default=64)
    parser.add_argument("--require-concurrent", action="store_true",
                        help="require both mail deliveries before completion even with a small file")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
        exercise(Path(temp).resolve(), args.cli.resolve(), args.mib, stack, args.require_concurrent)
    peak = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss / (1024**2 if sys.platform == "darwin" else 1024)
    print(f"Peak RSS of a child process {peak:.1f} MiB")
    assert peak < 256
