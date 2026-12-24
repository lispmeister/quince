#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/quince-crypto.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT

# Reference dependencies come from Quince's lockfile. Provide the two test
# frameworks separately, without running any dependency lifecycle scripts.
blood --version
node --version
node - <<'JS'
const assert = require('node:assert/strict')
const lock = require('./package-lock.json')
for (const name of ['hypercore-crypto', 'sodium-universal', 'sodium-native', 'noise-curve-ed',
  'noise-handshake', 'sodium-secretstream', '@hyperswarm/secret-stream', 'hyperdht']) {
  const pkg = 'node_modules/' + name
  const version = require('./' + pkg + '/package.json').version
  assert.equal(version, lock.packages[pkg].version, 'run npm ci --ignore-scripts')
  console.log(name, version)
}
JS

check_reference() {
  local repo="deps/$1" upstream=$2
  test -e "$repo/.git"
  git -C "$repo" merge-base --is-ancestor "$upstream" HEAD
  git -C "$repo" diff --exit-code "$upstream" -- '*.js' package.json
  git -C "$repo" log -1 --format="$1 Blood port %H"
  for file in node_modules/"$1"/*.js; do
    cmp "$file" "$repo/$(basename "$file")"
  done
}
check_reference hypercore-crypto fb5ce6da30660db7489940b13940757a6e7f7fee
check_reference noise-curve-ed c58b822af403fd1966d46c6f5e116932cba3c1eb
check_reference noise-handshake dc1f9c4398fa4335bbfdca5c4af25fdfdba86057

npm install --prefix "$work" --ignore-scripts --no-save --no-audit --no-fund --no-package-lock \
  brittle@3.19.1 tape@5.9.0
for suite in hypercore-crypto/test.js noise-curve-ed/test.js noise-handshake/test/cipher.js; do
  NODE_PATH="$work/node_modules" node "deps/$suite"
done

for family in identity curve symmetric secretbox secretstream; do
  blood build "crypto_${family}.main" -o "$work/$family"
  node "interop/crypto/$family/verify.mjs" "$work/$family"
done
