#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/quince-relay.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
check_relay_port() {
  local repo="deps/$1" upstream=$2
  git -C "$repo" merge-base --is-ancestor "$upstream" HEAD
  git -C "$repo" diff --exit-code "$upstream" -- '*.js' package.json
  git -C "$repo" log -1 --format="$1 Blood port %H"
  cmp "node_modules/$1/index.js" "$repo/index.js"
}
check_relay_port protomux 821a22a9f648c89717980add795af7cf01e9da34
check_relay_port blind-relay 14f3673be76469e69908f1517aa6648a1dcccb79
for family in pairing live mixed; do
  blood build "relay_$family.main" -o "$work/$family"
  node "interop/relay/$family/verify.mjs" "$work/$family"
done
