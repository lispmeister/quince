#!/usr/bin/env bash
# Native installer. Supply a local archive or use a published GitHub release.
set -euo pipefail
export LC_ALL=C

installer_error() { echo "quince installer: $*" >&2; exit 1; }
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) platform=linux-x86_64 ;;
  Darwin-arm64) platform=macos-arm64 ;;
  *) installer_error "supported targets are Linux x86-64 and macOS ARM64" ;;
esac
asset="quince-$platform.tar.gz"
if (( $# > 1 )) || [[ ${1:-} == --help ]]; then
  echo "usage: install.sh [PATH_TO_$asset]"
  echo 'Set QUINCE_INSTALL_DIR to choose a destination. With no archive, download the latest native release.'
  if (( $# > 1 )); then exit 2; fi
  exit 0
fi
target=${QUINCE_INSTALL_DIR:-"$HOME/.local/bin"}
mkdir -p "$target"
target=$(cd "$target" && pwd -P)
[[ ! -d "$target/quince" ]] || installer_error "$target/quince is a directory"
tmp=$(mktemp -d "$target/.quince-install.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT

if (( $# == 1 )); then
  [[ -f $1 && -f $1.sha256 ]] || installer_error "provide the archive and its adjacent .sha256 sidecar"
  cp "$1" "$tmp/$asset"
  cp "$1.sha256" "$tmp/$asset.sha256"
else
  base=https://github.com/lispmeister/quince/releases
  if [[ -n ${QUINCE_RELEASE_TAG:-} ]]; then
    [[ $QUINCE_RELEASE_TAG =~ ^v[0-9][A-Za-z0-9._-]*$ ]] || installer_error "invalid release tag"
    base="$base/download/$QUINCE_RELEASE_TAG"
  else
    base="$base/latest/download"
  fi
  for file in "$asset.sha256" "$asset"; do
    curl -fsSL --proto '=https' --proto-redir '=https' --max-time 120 \
      "$base/$file" -o "$tmp/$file" || installer_error "unable to download $file from $base"
  done
fi

sha256_file() {
  if command -v shasum >/dev/null; then shasum -a 256 < "$1"
  else sha256sum < "$1"
  fi | awk '{print $1}'
}
read -r expected name extra < "$tmp/$asset.sha256"
[[ $expected =~ ^[0-9a-f]{64}$ && $name == "$asset" && -z $extra ]] || installer_error "invalid checksum sidecar"
[[ $(sha256_file "$tmp/$asset") == "$expected" ]] || installer_error "archive checksum mismatch"
[[ -z ${QUINCE_SHA256:-} || $QUINCE_SHA256 == "$expected" ]] || installer_error "archive does not match pinned checksum"

# Stream just the named files. Never create paths or follow links from the tar.
tar -xOzf "$tmp/$asset" quince/MANIFEST.txt > "$tmp/manifest"
[[ $(awk -F= '$1=="platform" {print $2}' "$tmp/manifest") == "$platform" ]] || installer_error "wrong target platform"
digest=$(awk -F= '$1=="quince.sha256" {print $2}' "$tmp/manifest")
tar -xOzf "$tmp/$asset" quince/bin/quince > "$tmp/quince"
[[ -s $tmp/quince && $digest =~ ^[0-9a-f]{64}$ && $(sha256_file "$tmp/quince") == "$digest" ]] || installer_error "binary checksum mismatch"
chmod 755 "$tmp/quince"
"$tmp/quince" --help >/dev/null || installer_error "staged Quince cannot start on this host. Check the CPU, system loader and libc."
mv -f "$tmp/quince" "$target/quince"
echo "Installed $target/quince"
echo "Initialize a new test account with $target/quince ./.quince/my-account init"
