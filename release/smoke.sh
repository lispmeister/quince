#!/usr/bin/env bash
# Test only locally built release archives. No download or public bootstrap.
set -euo pipefail
export LC_ALL=C

if (( $# != 1 )); then echo "usage: $0 PATH_TO_ARCHIVE" >&2; exit 2; fi
root=$(cd "$(dirname "$0")/.." && pwd -P)
archive=$(cd "$(dirname "$1")" && pwd -P)/$(basename "$1")
tmp=$(mktemp -d "${TMPDIR:-/tmp}/quince-smoke.XXXXXXXX")
tmp=$(cd "$tmp" && pwd -P)

cleanup_smoke() {
  rm -rf "$tmp"
}
trap cleanup_smoke EXIT
trap 'exit 130' INT TERM
cd "$tmp"

# Restrict installation to the documented host tools.
mkdir home tools
for tool in bash uname mkdir mktemp cp rm awk shasum tar gzip chmod mv; do
  ln -s "$(command -v "$tool")" "tools/$tool"
done
isolated=(env -i "HOME=$tmp/home" "TMPDIR=$tmp" "PATH=$tmp/tools")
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
# A checksummed archive can still target an incompatible runtime. Supply
# an unlaunchable executable and valid digests to reach the startup check.
mkdir -p incompatible/quince/bin
printf '%s\n' '#!/does/not/exist' > incompatible/quince/bin/quince
digest=$(shasum -a 256 < incompatible/quince/bin/quince | awk '{print $1}')
sed "s/^quince.sha256=.*/quince.sha256=$digest/" quince/MANIFEST.txt > incompatible/quince/MANIFEST.txt
tar -czf "$name" -C incompatible quince
shasum -a 256 "$name" > "$name.sha256"
if "${isolated[@]}" "$root/install.sh" "$name" >bad-log 2>&1; then
  echo 'Installer replaced a working binary with an incompatible executable' >&2
  exit 1
fi
grep -q 'staged Quince cannot start' bad-log
cmp "$bin" quince/bin/quince
echo "PASS  native installation, documentation, checksums and failed-update rollback"
