"""Opt-in directory fixture with its own account, key and access list."""

from contextlib import ExitStack
import json
from pathlib import Path
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from transfers import Account, wait


def refused(account, *args):
    p = subprocess.run([account.cli, account.root, *args], env={"PATH": ""}, capture_output=True, timeout=9)
    assert p.returncode != 0 and not p.stdout, args[0]


def check(cli, stack, base):
    seed, a, b, d = [Account(base, name, cli, stack) for name in ("seed", "a", "b", "directory")]
    host = "127.0.0.1"
    for account in (a, b):
        seed.run("allow", account.key)
        d.run("allow", account.key)
    seed_port = seed.start("bootstrap", host, "0")
    daemon = subprocess.Popen([cli, d.root, "directory-serve", host, "0"], env={"PATH": ""},
                              text=True, stdout=subprocess.PIPE)
    stack.callback(daemon.terminate)
    line = daemon.stdout.readline()
    assert line.startswith("directory "), line
    port = int(line.split()[1])
    cfg = {"bind": host, "httpPort": 0, "smtpPort": 0, "pop3Port": 0,
           "bootstrap": [{"host": host, "port": seed_port}]}
    a.run("configure", "-", stdin=json.dumps(cfg))
    assert json.loads(a.run("config")).get("directory") is None
    refused(a, "directory", "list")
    cfg["directory"] = {"host": host, "port": port, "publicKey": d.key}
    for account in (a, b):
        account.run("configure", "-", stdin=json.dumps(cfg))
        account.start()
    assert b.run("directory", "list") == ""
    listing = {"name": "alice", "key": a.key}
    assert json.loads(a.run("directory", "publish", "alice")) == listing
    assert json.loads(b.run("directory", "lookup", "alice")) == listing
    assert json.loads(b.run("directory", "list")) == listing
    assert b.run("contacts") == ""
    refused(b, "enqueue", "alice", "Subject", "body")
    refused(b, "enqueue", a.key, "Subject", "body")
    refused(b, "directory", "publish", "alice")
    refused(b, "directory", "withdraw", "alice")
    assert json.loads(a.run("directory", "withdraw", "alice")) == listing
    refused(b, "directory", "lookup", "alice")
    assert b.run("directory", "list") == ""
    b.run("allow", a.key)
    a.run("allow", b.key)
    daemon.terminate()
    daemon.wait(timeout=3)
    refused(b, "directory", "lookup", "alice")
    message = b.run("enqueue", a.key, "Independent", "Known-key delivery").split()[1]
    wait(lambda: message in a.run("inbox").splitlines())
    print("PASS directory opt-in, lookup, approval, ownership, withdrawal and outage")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
        check(Path(sys.argv[1]).resolve(), stack, Path(temp).resolve())
