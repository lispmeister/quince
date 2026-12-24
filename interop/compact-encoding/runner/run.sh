#!/usr/bin/env bash
set -euo pipefail

if (( $# > 1 )); then
  echo "Usage: $0 [local-reference-repository]" >&2
  exit 2
fi

root=$(cd "$(dirname "$0")/../../.." && pwd)
port="$root/deps/compact-encoding"
source_repo=${1:-"$port"}
if [[ ! -e "$port/.git" ]]; then
  echo "Missing Compact Encoding submodule. Run git submodule update --init --recursive." >&2
  exit 1
fi

tmp=$(mktemp -d "$(cd "${TMPDIR:-/tmp}" && pwd)/quince-uint.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
ref="$tmp/reference"
git clone --quiet --no-checkout -- "$source_repo" "$ref"
cd "$root"

dir=interop/compact-encoding
commit=$(node -p "require('./$dir/reference/uint.json').commit")
if ! git -C "$ref" checkout --quiet --detach "$commit"; then
  echo "Pass a local repository containing upstream commit $commit." >&2
  exit 1
fi
echo "Compact Encoding reference $commit"
git -C "$port" log -1 --format="Blood port %H"
node --version
npm --version
blood --version

(
  cd "$ref"
  npm install --ignore-scripts --include=dev --no-audit --no-fund --no-save --no-package-lock \
    b4a@1.7.5 brittle@3.19.1 prettier@3.10.3 prettier-config-holepunch@1.0.0
  npm test
)
node "$dir/reference/test.mjs" "$ref"
blood build uint_adapter.main -o "$tmp/uint_adapter"
node "$dir/runner/verify.mjs" "$ref" "$tmp/uint_adapter"
