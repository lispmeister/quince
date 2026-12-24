#!/usr/bin/env bash
# Exercise a stable mismatch from build through packaging with a private
# parent index. Never change a real checkout or its submodule working trees.
set -euo pipefail
export LC_ALL=C TZ=UTC
root=$(cd "$(dirname "$0")/.." && pwd -P)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/quince-pins.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
cp "$1" "$tmp/quince"
cd "$root"
source release/manifest.sh

older=$(git -C deps/hyperdht rev-parse HEAD^)
export GIT_INDEX_FILE="$tmp/index"
git read-tree HEAD
git update-index --cacheinfo "160000,$older,deps/hyperdht"
# Mimic the development receipt for the unmodified binary under this
# alternate pin. Input comparison alone would accept the same mismatch.
record_inputs > "$tmp/quince.build"
record_binary "$tmp/quince" >> "$tmp/quince.build"
grep -Fxq "deps/hyperdht.index=$older" "$tmp/quince.build"
if release/package.sh "$tmp/quince" "$tmp/rejected" 2>"$tmp/error"; then
  echo "Packager accepted a mismatched submodule" >&2
  exit 1
fi
grep -Fq 'Submodule deps/hyperdht does not match the recorded pin' "$tmp/error"
echo 'PASS  distribution rejects an unchanged build with a mismatched submodule pin'
