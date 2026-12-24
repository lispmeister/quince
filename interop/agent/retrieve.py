"""Verify unstuffed POP3 octets and decoded text with the standard library."""

import json
import poplib
import sys
from email import policy
from email.parser import BytesParser

case = json.load(sys.stdin)
client = poplib.POP3("127.0.0.1", case["port"], timeout=5)
try:
    client.user("user")
    client.pass_(case["token"])
    response, lines, octets = client.retr(1)
    raw = b"\r\n".join(lines) + b"\r\n"
    assert octets == len(raw)
    assert response == b"+OK %d octets" % octets
    assert client.stat() == (1, octets)
    assert client.list(1) == b"+OK 1 %d" % octets
    message = BytesParser(policy=policy.default).parsebytes(raw)
    assert message.is_multipart() == case["attached"]
    text = message.get_body(preferencelist=("plain",))
    assert text.get_payload(decode=True) == case["text"].encode()
    if case["attached"]:
        assert next(message.iter_attachments()).get_payload(decode=True) == b"extra"
    sys.stdout.buffer.write(raw)
finally:
    client.quit()
