#!/usr/bin/env bash
# Build the C reference and exercise the locked Node addon in an isolated tree.
set -euo pipefail

root=$(cd "$(dirname "$0")/../../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"

checkout() {
  local repo=$1 ref=$2 expected=$3 dir=${1##*/}
  git init -q "$dir"
  git -C "$dir" fetch --quiet --depth=1 "https://github.com/$repo.git" "$ref"
  git -C "$dir" checkout --quiet --detach FETCH_HEAD
  local actual
  actual=$(git -C "$dir" rev-parse HEAD)
  echo "$repo $actual"
  if [[ $actual != "$expected" ]]; then
    echo "Expected $repo at $expected" >&2
    exit 1
  fi
}

udx=25b063b9f708e7990383446a65280b32c56325ae
checkout holepunchto/udx-native refs/tags/v1.19.2 636d838d1ae8061d7eee635d0406c62b1276a2df
checkout holepunchto/libudx "$udx" "$udx"
checkout libuv/libuv refs/tags/v1.48.0 e9f29cb984231524e3931aa0ae2c5dae1a32884e

# Isolate test tools from Quince's locked runtime dependencies.
printf '{"private":true}\n' > package.json
npm install --ignore-scripts --no-audit --no-fund cmake-fetch@1.6.0 brittle@3.19.1
mkdir quince
cp -f "$root/package.json" "$root/package-lock.json" quince/
(cd quince && npm ci --ignore-scripts --no-audit --no-fund --omit=dev)
addon=quince/node_modules/udx-native
node -e 'require("node:assert/strict").equal(require("./quince/node_modules/udx-native/package.json").version, "1.19.2")'
cmp udx-native/CMakeLists.txt "$addon/CMakeLists.txt"
grep -F 'github:holepunchto/libudx#25b063b' "$addon/CMakeLists.txt"
grep -F 'github:libuv/libuv@1.48.0' libudx/CMakeLists.txt

# Keep assertions active and use pre-C23 callback declarations in upstream tests.
cmake -S libudx -B build -G Ninja -DCMAKE_BUILD_TYPE=Debug -DCMAKE_C_STANDARD=17 \
  "-Dcmake-fetch_DIR=$tmp/node_modules/cmake-fetch" \
  "-DFETCHCONTENT_SOURCE_DIR_GITHUB+LIBUV+LIBUV=$tmp/libuv"
cmake --build build --parallel 4
ctest --test-dir build -j 1 --no-tests=error --output-on-failure

# The npm package ships the prebuilt addon but omits its tests.
cp -rf udx-native/test "$addon/"
node --version
timeout 120 node "$addon/test/stream.js"
