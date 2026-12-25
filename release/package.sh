#!/usr/bin/env bash
# Package the release binary built and tested by the native CI matrix.
set -euo pipefail
export LC_ALL=C TZ=UTC COPYFILE_DISABLE=1

if (( $# < 2 || $# > 3 )); then
  echo "usage: $0 PATH_TO_QUINCE OUTPUT_DIR [linux-x86_64|macos-arm64]" >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/.." && pwd -P)
binary=$1
mkdir -p "$2"
output=$(cd "$2" && pwd -P)
[[ -f $binary && -x $binary ]] || { echo "Missing native binary: $binary" >&2; exit 1; }
[[ -f $binary.build ]] || { echo "Missing build receipt. Run release/build.sh first." >&2; exit 1; }
tmp=$(mktemp -d "${TMPDIR:-/tmp}/quince-dist.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
tmp=$(cd "$tmp" && pwd -P)
tree=$tmp/quince
mkdir -p "$tree/bin" "$tree/licenses/blood"
cp "$binary" "$tree/bin/quince"
cp "$binary.build" "$tmp/receipt"
cd "$root"
source release/manifest.sh
record_inputs distribution > "$tree/MANIFEST.txt"
record_binary "$tree/bin/quince" >> "$tree/MANIFEST.txt"
[[ ${3:-$platform} == "$platform" ]] || { echo "Platform mismatch: $platform" >&2; exit 1; }
cmp -s "$tmp/receipt" "$tree/MANIFEST.txt" || {
  echo "Executable or release inputs differ from the build receipt. Rebuild with release/build.sh." >&2
  exit 1
}
cp LICENSE "$tree/"
source_url="https://github.com/lispmeister/quince/blob/$revision"
for name in app storage agent mail; do
  mkdir "$tree/$name"
  # Keep the user guides local. Development references live at the tested commit.
  sed -E "s@]\\(\\.\\./(e2e|\\.github)/@]($source_url/\\1/@g" \
    "$name/README.md" > "$tree/$name/README.md"
done
for name in LICENSE THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt; do
  cp "$tools/$name" "$tree/licenses/blood/"
done
cp release/USAGE.md "$tree/README.md"
cp config.example.json "$tree/"
mkdir "$tree/docs"
cp docs/native-files.md docs/native-peers.md "$tree/docs/"
sed -E "s@]\\(\\.\\./e2e/@]($source_url/e2e/@g" docs/relay-pilot.md > "$tree/docs/relay-pilot.md"
cp docs/quince-relay.service "$tree/docs/"

while read -r _ path; do
  mkdir -p "$tree/licenses/$path"
  for notice in "$path"/LICENSE* "$path"/NOTICE* "$path"/COPYING*; do
    if [[ -f $notice ]]; then cp "$notice" "$tree/licenses/$path/"; fi
  done
  compgen -G "$tree/licenses/$path/LICENSE*" >/dev/null || { echo "Missing license for $path" >&2; exit 1; }
done <<< "$pins"

# Stable order and timestamps avoid packaging filesystem and gzip timestamps.
(
  cd "$tree"
  find . -type f | LC_ALL=C sort > "$tmp/contents"
  while IFS= read -r path; do shasum -a 256 "$path"; done < "$tmp/contents" > SHA256SUMS
  find . -type f -exec chmod 644 {} +
  chmod 755 bin/quince
  find . -type f -exec touch -t 200001010000 {} +
)
archive="quince-$platform.tar.gz"
(
  cd "$tmp"
  find quince -type f | LC_ALL=C sort > paths
  tar --format=ustar -cf - -T paths | gzip -n > "$archive"
  shasum -a 256 "$archive" > "$archive.sha256"
  cp "$archive" "$archive.sha256" "$output/"
)
printf 'Packaged %s/%s\n' "$output" "$archive"
