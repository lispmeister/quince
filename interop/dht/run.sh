#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/quince-dht.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
node --version
blood --version
check_dht_port() {
  local repo="deps/$1" upstream=$2
  git -C "$repo" merge-base --is-ancestor "$upstream" HEAD
  git -C "$repo" diff --exit-code "$upstream" -- '*.js' package.json
  git -C "$repo" log -1 --format="$1 Blood port %H"
  for file in node_modules/"$1"/{index,lib/*}.js; do
    cmp "$file" "$repo/${file#node_modules/$1/}"
  done
}
check_dht_port dht-rpc 3e6aa62669d41eed40a0eaeda0b56a44360d4930
check_dht_port hyperdht 4b0f9092c44eb40e9cf9799d76d3fe8da107b329
blood build dht_live.main -o "$work/socket"
"$work/socket"
for family in rpc records network direct maintained; do
  name="dht_$family"
  if [[ $family == rpc ]]; then name=dht_rpc_adapter; fi
  blood build "$name.main" -o "$work/$family"
  node "interop/dht/$family/verify.mjs" "$work/$family"
done
blood build dht_server.main -o "$work/server"
node interop/dht/server/verify.mjs "$work/server" "$work/direct"
