#!/usr/bin/env bash
# Build the executable once. Package only these bytes after testing them.
set -euo pipefail
export LC_ALL=C TZ=UTC

if (( $# != 1 )); then echo "usage: $0 PATH_TO_QUINCE" >&2; exit 2; fi
root=$(cd "$(dirname "$0")/.." && pwd -P)
mkdir -p "$(dirname "$1")"
output=$(cd "$(dirname "$1")" && pwd -P)
binary=$output/$(basename "$1")
[[ ! -d $binary && ! -d $binary.build ]] || { echo "Expected a file path: $binary" >&2; exit 1; }
tmp=$(mktemp -d "$output/.quince-build.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT

cd "$root"
source release/manifest.sh
record_inputs > "$tmp/receipt"
blood build quince.main --release -o "$tmp/quince"
record_inputs > "$tmp/after"
cmp -s "$tmp/receipt" "$tmp/after" || { echo "Release inputs changed during build" >&2; exit 1; }
record_binary "$tmp/quince" >> "$tmp/receipt"
mv -f "$tmp/quince" "$binary"
mv -f "$tmp/receipt" "$binary.build"
printf 'Built %s and %s.build\n' "$binary" "$binary"
