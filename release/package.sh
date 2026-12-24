#!/usr/bin/env bash
# Package the release binary built and tested by the native CI matrix.
set -euo pipefail
export LC_ALL=C TZ=UTC COPYFILE_DISABLE=1

if (( $# < 2 || $# > 3 )); then
  echo "usage: $0 PATH_TO_QUINCE OUTPUT_DIR [linux-x86_64|macos-arm64]" >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/.." && pwd -P)
binary=$1
mkdir -p "$2"
output=$(cd "$2" && pwd -P)
[[ -f $binary && -x $binary ]] || { echo "Missing native binary: $binary" >&2; exit 1; }
format=$(file -b "$binary")
case "$(uname -s)-$(uname -m):$format" in
  Linux-x86_64:ELF*64-bit*x86-64*) platform=linux-x86_64 ;;
  Darwin-arm64:Mach-O*64-bit*arm64*) platform=macos-arm64 ;;
  *) echo "Unsupported host or binary ($format)" >&2; exit 1 ;;
esac
[[ ${3:-$platform} == "$platform" ]] || { echo "Platform mismatch: $platform" >&2; exit 1; }

# Resolve the installed toolchain without GNU readlink -f (absent on older macOS).
compiler=$(command -v blood)
while [[ -L $compiler ]]; do
  link=$(readlink "$compiler")
  case "$link" in
    /*) compiler=$link ;;
    *) compiler=$(dirname "$compiler")/$link ;;
  esac
done
tools=$(cd "$(dirname "$compiler")" && pwd -P)
test -s "$tools/std-store/sysroot.k2"
toolchain=$(blood --version)
clang_version=$(clang --version | sed -n '1p')
tmp=$(mktemp -d "${TMPDIR:-/tmp}/quince-dist.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
tmp=$(cd "$tmp" && pwd -P)
tree=$tmp/quince
mkdir -p "$tree/bin" "$tree/licenses/blood"
cp "$binary" "$tree/bin/quince"
cd "$root"
cp LICENSE "$tree/"
revision=$(git rev-parse --verify HEAD)
source_url="https://github.com/lispmeister/quince/blob/$revision"
for name in app storage agent mail; do
  mkdir "$tree/$name"
  # Keep the user guides local. Development references live at the tested commit.
  sed -E "s@]\\(\\.\\./(interop|src|\\.github)/@]($source_url/\\1/@g" \
    "$name/README.md" > "$tree/$name/README.md"
done
for name in LICENSE THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt; do
  cp "$tools/$name" "$tree/licenses/blood/"
done
cp release/USAGE.md "$tree/README.md"

sha256_file() { shasum -a 256 < "$1" | awk '{ print $1 }'; }
state=clean
if ! git diff --quiet HEAD -- || [[ -n $(git ls-files --others --exclude-standard) ]]; then state=modified; fi
binary_digest=$(sha256_file "$tree/bin/quince")
compiler_digest=$(sha256_file "$compiler")
library_digest=$(sha256_file "$tools/std-store/sysroot.k2")
{
  printf 'platform=%s\n' "$platform"
  printf 'quince.commit=%s\n' "$revision"
  printf 'quince.source=%s\n' "$state"
  printf 'quince.sha256=%s\n' "$binary_digest"
  printf 'blood.version=%s\n' "$toolchain"
  printf 'blood.sha256=%s\n' "$compiler_digest"
  printf 'blood.sysroot.sha256=%s\n' "$library_digest"
  printf 'clang.version=%s\n' "$clang_version"
  printf 'build.command=blood build quince.main --release\n'
  git ls-files --stage -- deps | awk '$1 == "160000" {print $2, $4}' > "$tmp/pins"
  [[ -s $tmp/pins ]] || { echo "No submodule pins found" >&2; exit 1; }
  while read -r pin path; do
    [[ -e "$path/.git" && -f "$path/package.blood" ]] || { echo "Missing submodule $path" >&2; exit 1; }
    actual=$(git -C "$path" rev-parse --verify HEAD)
    printf '%s.commit=%s\n%s.index=%s\n' "$path" "$actual" "$path" "$pin"
    mkdir -p "$tree/licenses/$path"
    for notice in "$path"/LICENSE* "$path"/NOTICE* "$path"/COPYING*; do
      if [[ -f $notice ]]; then cp "$notice" "$tree/licenses/$path/"; fi
    done
    compgen -G "$tree/licenses/$path/LICENSE*" >/dev/null || { echo "Missing license for $path" >&2; exit 1; }
  done < "$tmp/pins"
} > "$tree/MANIFEST.txt"

# Stable order and timestamps avoid packaging filesystem and gzip timestamps.
(
  cd "$tree"
  find . -type f | LC_ALL=C sort > "$tmp/contents"
  while IFS= read -r path; do shasum -a 256 "$path"; done < "$tmp/contents" > SHA256SUMS
  find . -type f -exec chmod 644 {} +
  chmod 755 bin/quince
  find . -type f -exec touch -t 200001010000 {} +
)
archive="quince-$platform.tar.gz"
(
  cd "$tmp"
  find quince -type f | LC_ALL=C sort > paths
  tar --format=ustar -cf - -T paths | gzip -n > "$archive"
  shasum -a 256 "$archive" > "$archive.sha256"
  cp "$archive" "$archive.sha256" "$output/"
)
printf 'Packaged %s/%s\n' "$output" "$archive"
