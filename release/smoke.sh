#!/usr/bin/env bash
# Test only locally built release archives. No download or public bootstrap.
set -euo pipefail
export LC_ALL=C

if (( $# != 1 )); then echo "usage: $0 PATH_TO_ARCHIVE" >&2; exit 2; fi
root=$(cd "$(dirname "$0")/.." && pwd -P)
archive=$(cd "$(dirname "$1")" && pwd -P)/$(basename "$1")
tmp=$(mktemp -d "${TMPDIR:-/tmp}/quince-smoke.XXXXXXXX")
tmp=$(cd "$tmp" && pwd -P)
receiver=
seed_pid=
sender=
cleanup_smoke() {
  for pid in "$sender" "$receiver" "$seed_pid"; do
    if [[ -n $pid ]]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  rm -rf "$tmp"
}
trap cleanup_smoke EXIT
trap 'exit 130' INT TERM
cd "$tmp"

# An allowlist makes the absence of a JavaScript runtime testable even when
# CI installed Node for the separate interoperability suites.
mkdir home tools
for tool in bash uname mkdir mktemp cp rm awk shasum tar gzip chmod mv; do
  ln -s "$(command -v "$tool")" "tools/$tool"
done
isolated=(env -i "HOME=$tmp/home" "TMPDIR=$tmp" "PATH=$tmp/tools")
"${isolated[@]}" bash -c 'for name in node npm bun deno; do if command -v "$name"; then exit 1; fi; done'
"${isolated[@]}" "$root/install.sh" "$archive"
bin=$tmp/home/.local/bin/quince
test -x "$bin"
tar -xzf "$archive"
(cd quince && shasum -a 256 -c SHA256SUMS >/dev/null)
cmp "$bin" quince/bin/quince
for guide in quince/docs/native-files.md quince/docs/native-peers.md quince/README.md quince/{agent,app,mail,storage}/README.md; do
  test -s "$guide"
  # Check the local file target of every Markdown link in the user guides.
  while IFS= read -r link; do
    target=${link:2}
    target=${target%\)}
    case "$target" in
      https://*|'#'*) continue ;;
    esac
    test -f "${guide%/*}/${target%%#*}" || { echo "Broken link in $guide: $target" >&2; exit 1; }
  done < <(grep -Eo '][(][^)]+[)]' "$guide")
done
for notice in "$root"/deps/*/LICENSE* "$root"/deps/*/NOTICE*; do
  if [[ -f $notice ]]; then cmp "$notice" "quince/licenses/${notice#"$root"/}"; fi
done
# Corrupt an archive while retaining its original sidecar. Installation must
# fail without replacing the previously installed binary.
name=$(basename "$archive")
cp "$archive" "$name"
cp "$archive.sha256" "$name.sha256"
printf 'changed' >> "$name"
if "${isolated[@]}" "$root/install.sh" "$name" >bad-log 2>&1; then
  echo 'Installer accepted a changed archive' >&2
  exit 1
fi
grep -q 'archive checksum mismatch' bad-log
cmp "$bin" quince/bin/quince

"${isolated[@]}" "$bin" --help > help
for command in search reindex transfers stage introductions presence directory; do
  grep -qw "$command" help
done
cmp "$root/config.example.json" quince/config.example.json
"${isolated[@]}" "$bin" local init >/dev/null
"${isolated[@]}" "$bin" local configure quince/config.example.json
"${isolated[@]}" "$bin" local config > config
grep -Fq '"bootstrap":[]' config
grep -Fq '"publicDht":false' config
alice=$("${isolated[@]}" "$bin" alice init)
bob=$("${isolated[@]}" "$bin" bob init)
[[ $alice =~ ^[0-9a-f]{64}$ && $bob =~ ^[0-9a-f]{64}$ && $alice != "$bob" ]]
[[ $("${isolated[@]}" "$bin" alice init) == "$alice" ]]
"${isolated[@]}" "$bin" alice allow "$bob"
"${isolated[@]}" "$bin" bob allow "$alice"
"${isolated[@]}" "$bin" bob receive 127.0.0.1 0 > port &
receiver=$!
for ((i = 0; i < 100; i++)); do
  if [[ -s port ]]; then break; fi
  kill -0 "$receiver"
  sleep 0.05
done
read -r port < port
[[ $port =~ ^[0-9]+$ && $port -gt 0 && $port -le 65535 ]]
sent=$("${isolated[@]}" "$bin" alice send "$bob" 127.0.0.1 "$port" "Release smoke" "Local test")
wait "$receiver"
receiver=
id=$("${isolated[@]}" "$bin" bob inbox)
[[ $id =~ ^[0-9a-f]{32}$ && $sent == "sent $id" ]]
remaining=$("${isolated[@]}" "$bin" alice queue)
[[ -z $remaining ]]
verify_delivery() {
  local id=$1 body=$2
  "${isolated[@]}" "$bin" bob read "$id" > message.eml
  grep -q '^X-Quince-Signature: ' message.eml
  printf '%s\r\n' "$body" > expected-body
  tail -c "$((${#body} + 2))" message.eml | cmp expected-body -
}
verify_delivery "$id" 'Local test'
"${isolated[@]}" "$bin" bob reindex
"${isolated[@]}" "$bin" bob search 'subject=Release+smoke&q=Local' > matches
grep -Fq "$id" matches
"${isolated[@]}" "$bin" alice peers alias review "$bob"
"${isolated[@]}" "$bin" alice peers show review > peer
grep -Fq "$bob" peer
"${isolated[@]}" "$bin" alice disallow "$bob"
if "${isolated[@]}" "$bin" alice enqueue review Revoked Forbidden >denied 2>&1; then
  echo 'Revoked alias was able to queue mail' >&2
  exit 1
fi
"${isolated[@]}" "$bin" alice peers show review > peer
grep -Fq '"allowed":false' peer
"${isolated[@]}" "$bin" alice allow "$bob"
"${isolated[@]}" "$bin" alice queue status "$id" > status
grep -Fq '"sent"' status
echo "PASS  verified archive, installed without JS, rejected corruption and delivered signed loopback mail"

# No JS rendezvous or external daemon. Check that the installed program
# can supervise its own roles with the same restricted executable path.
await_output() {
  local pid=$1 log=$2 pattern=$3 i
  for ((i = 0; i < 250; i++)); do
    if grep -q "^$pattern" "$log"; then return 0; fi
    kill -0 "$pid"
    sleep 0.05
  done
  echo "Timed out waiting for $pattern" >&2
  cat "$log" >&2
  return 1
}
"${isolated[@]}" "$bin" seed allow "$alice"
"${isolated[@]}" "$bin" seed allow "$bob"
"${isolated[@]}" "$bin" seed bootstrap 127.0.0.1 0 > seed.log &
seed_pid=$!
await_output "$seed_pid" seed.log 'bootstrap '
read -r _ port < seed.log
for account in alice bob; do
  "${isolated[@]}" "$bin" "$account" configure - <<JSON
{"bind":"127.0.0.1","httpPort":0,"pop3Port":0,"smtpPort":0,"bootstrap":[{"host":"127.0.0.1","port":$port}]}
JSON
done
"${isolated[@]}" "$bin" bob run > bob.log &
receiver=$!
"${isolated[@]}" "$bin" alice run > alice.log &
sender=$!
await_output "$sender" alice.log 'registered '
await_output "$receiver" bob.log 'registered '
queued=$("${isolated[@]}" "$bin" alice enqueue "$bob" "Native seed" "By key")
id=${queued#queued }
[[ $id =~ ^[0-9a-f]{32}$ ]]
await_output "$sender" alice.log "sent $id"
remaining=$("${isolated[@]}" "$bin" alice queue)
[[ -z $remaining ]]
verify_delivery "$id" 'By key'
printf 'Native file\n' > alice/media/note.txt
queued=$("${isolated[@]}" "$bin" alice enqueue review "Side file" "For Bob" --file note.txt)
file_id=${queued#queued }
await_output "$sender" alice.log "sent $file_id"
for ((i = 0; i < 400; i++)); do
  "${isolated[@]}" "$bin" bob transfers --all > progress
  if grep -Fq '"receipt":true' progress; then break; fi
  sleep 0.05
done
grep -Fq '"receipt":true' progress
grep -Fq "$file_id" progress
cmp alice/media/note.txt "bob/media/$alice/note.txt"
kill "$sender" "$receiver"
wait "$sender"
sender=
wait "$receiver"
receiver=
kill "$seed_pid"
wait "$seed_pid"
seed_pid=
[[ $("${isolated[@]}" "$bin" bob init) == "$bob" ]]
"${isolated[@]}" "$bin" bob search 'subject=Side+file' > matches
grep -Fq "$file_id" matches
echo 'PASS  native example, grants, revocation, search, private DHT, signed mail, verified file and restart without JavaScript'
