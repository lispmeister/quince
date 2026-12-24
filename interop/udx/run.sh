#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/quince-udx.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
node --version
blood --version
git -C deps/libudx log -1 --format="libudx port %H"
ref=25b063b9f708e7990383446a65280b32c56325ae
git -C deps/libudx merge-base --is-ancestor "$ref" HEAD
git -C deps/libudx diff --exit-code "$ref" -- src include test CMakeLists.txt
test "$(node -p "require('./node_modules/udx-native/package.json').version")" = 1.19.2
for family in packets streams advanced; do
  blood build "udx_${family}.main" -o "$work/$family"
  node "interop/udx/$family/verify.mjs" "$work/$family"
done
