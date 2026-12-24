#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/quince-noise.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
node --version
blood --version

check_noise_port() {
  local repo="deps/$1" upstream=$2
  git -C "$repo" merge-base --is-ancestor "$upstream" HEAD
  git -C "$repo" diff --exit-code "$upstream" -- '*.js' package.json
  git -C "$repo" log -1 --format="$1 Blood port %H"
}
check_noise_port noise-handshake dc1f9c4398fa4335bbfdca5c4af25fdfdba86057
check_noise_port hyperdht 4b0f9092c44eb40e9cf9799d76d3fe8da107b329
check_noise_port hyperswarm-secret-stream 3df4ba9571a8122227f66ae62aa6c2488547246b
for file in lib/messages.js lib/noise-wrap.js lib/constants.js; do
  cmp "deps/hyperdht/$file" "node_modules/hyperdht/$file"
done
cmp deps/hyperswarm-secret-stream/index.js node_modules/@hyperswarm/secret-stream/index.js
cmp deps/noise-handshake/noise.js node_modules/noise-handshake/noise.js
npm install --prefix "$work" --ignore-scripts --no-save --no-audit --no-fund --no-package-lock brittle@3.19.1
for suite in noise-handshake/test/{handshake,payload}.js hyperdht/test/messages.js hyperswarm-secret-stream/test.js; do
  NODE_PATH="$work/node_modules" node "deps/$suite"
done

for family in payload stream session; do
  blood build "noise_${family}.main" -o "$work/$family"
  node "interop/noise/$family/verify.mjs" "$work/$family"
done
