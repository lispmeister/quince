# Shared by build.sh and package.sh, run from the workspace root with pipefail.
sha256_file() { shasum -a 256 < "$1" | awk '{ print $1 }'; }

# Also expose the verified revision, toolchain directory and dependency pins
# for packaging the corresponding documentation and notices.
record_inputs() {
  local compiler link state changes sources toolchain compiler_digest library_digest
  local clang_version pin path actual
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
  compiler_digest=$(sha256_file "$compiler")
  library_digest=$(sha256_file "$tools/std-store/sysroot.k2")
  clang_version=$("${BLOOD_CC:-clang}" --version | sed -n '1p')

  revision=$(git rev-parse --verify HEAD)
  changes=$(git status --porcelain --ignore-submodules=none)
  state=clean
  if [[ -n $changes ]]; then state=modified; fi
  # Distinguish builds even when both worktrees are marked modified.
  sources=$(find . \( -name .git -o -name .blood -o -name node_modules \) -prune -o \
    -type f -name '*.blood' -exec shasum -a 256 {} + | sort | shasum -a 256 | awk '{print $1}')
  printf 'quince.commit=%s\n' "$revision"
  printf 'quince.source=%s\n' "$state"
  printf 'quince.sources.sha256=%s\n' "$sources"
  printf 'blood.version=%s\n' "$toolchain"
  printf 'blood.sha256=%s\n' "$compiler_digest"
  printf 'blood.sysroot.sha256=%s\n' "$library_digest"
  printf 'clang.version=%s\n' "$clang_version"
  printf 'build.command=blood build quince.main --release\n'

  pins=$(git ls-files --stage -- deps | awk '$1 == "160000" {print $2, $4}')
  [[ -n $pins ]] || { echo "No submodule pins found" >&2; exit 1; }
  while read -r pin path; do
    [[ -e "$path/.git" && -f "$path/package.blood" ]] || { echo "Missing submodule $path" >&2; exit 1; }
    actual=$(git -C "$path" rev-parse --verify HEAD)
    if [[ ${1:-} == distribution && $actual != "$pin" ]]; then
      echo "Submodule $path does not match the recorded pin $pin" >&2
      exit 1
    fi
    printf '%s.commit=%s\n%s.index=%s\n' "$path" "$actual" "$path" "$pin"
  done <<< "$pins"
  if [[ ${1:-} == distribution && $state != clean ]]; then
    echo "Packaging requires a clean checkout, including all pinned submodules" >&2
    exit 1
  fi
}

record_binary() {
  local format digest
  format=$(file -b "$1")
  case "$(uname -s)-$(uname -m):$format" in
    Linux-x86_64:ELF*64-bit*x86-64*) platform=linux-x86_64 ;;
    Darwin-arm64:Mach-O*64-bit*arm64*) platform=macos-arm64 ;;
    *) echo "Unsupported host or binary ($format)" >&2; exit 1 ;;
  esac
  digest=$(sha256_file "$1")
  printf 'platform=%s\n' "$platform"
  printf 'quince.sha256=%s\n' "$digest"
}
