# Native release checks

The two supported targets are Linux x86-64 (`linux-x86_64`) and macOS ARM64 (`macos-arm64`). Build on the target architecture. The [Blood workflow](../.github/workflows/blood.yml) checks a recursive checkout, verifies the latest stable Blood archive and runs the Blood workspace and [compiled end-to-end tests](../e2e/README.md). It retains artifacts without publishing a GitHub Release.

Linux binaries require the x86-64 glibc loader and a compatible libc. The reviewed CI build requires `GLIBC_2.34` and `GLIBC_ABI_DT_RELR`. Older systems and musl-only hosts may need a local build. The installer runs the verified staged executable with `--help` before replacing an existing installation.

## Build and verify locally

Use a clean checkout and keep the output directory outside the source tree. Install the latest stable Blood release and its matching standard library and skill. Update daily and repeat verification after each toolchain change.

```sh
git submodule update --init --recursive
blood update
blood --version
blood test --engine vm
blood test --engine native
blood check
blood lint
work=$(mktemp -d)
release/build.sh "$work/quince"
blood build quince_e2e.main -o "$work/quince-e2e"
"$work/quince-e2e" "$work/quince" 1024
release/package.sh "$work/quince" "$work/artifacts"
release/smoke.sh "$work"/artifacts/quince-*.tar.gz
```

`release/build.sh` builds the executable and writes a receipt beside it as `quince.build`. Keep both files together. CI runs the application tests on that executable. The receipt records the commit, working-tree state, a digest of Blood sources, Git submodule index pins and checked-out commits, toolchain version, compiler and standard library hashes, Clang version, target and executable hash. The build checks that its inputs stayed consistent during compilation.

`release/package.sh` verifies the staged executable and current inputs against that receipt. If either changed, rebuild and retest. The optional third argument asserts the expected target, as used in CI. The archive includes the verified receipt as `MANIFEST.txt`, CLI documentation, Quince license, Blood notices and all submodule licenses and notices, including companion `LICENSE-*` files. The receipt guards against accidental mismatches. It is unsigned. Development builds may be labeled `modified`. Packaging requires a clean checkout with every dependency at its recorded revision, even if the build receipt matches.

The output consists of `quince-PLATFORM.tar.gz` and its adjacent `.tar.gz.sha256` sidecar. Each archive contains per-file `SHA256SUMS`. The smoke test checks the installed binary and license files and rejects both corrupt updates and executables that fail to start. The compiled test driver exercises the same binary before packaging. No external peers or account data are needed.

## Install from a local artifact

Keep the archive and checksum together. On Linux x86-64, for example, run

```sh
./install.sh /path/to/quince-linux-x86_64.tar.gz
~/.local/bin/quince ./.quince/my-account init
```

For macOS ARM64 use `quince-macos-arm64.tar.gz`. Set `QUINCE_INSTALL_DIR` to change the destination. The installer replaces the executable only after verifying the archive digest, expected platform and binary digest. It leaves existing accounts untouched. The optional `QUINCE_SHA256` variable pins the lowercase archive digest from an independent trusted source. A checksum downloaded alongside an archive detects corruption but cannot authenticate its origin.

When no local path is given, `install.sh` requests the matching native archive and sidecar from the latest GitHub release or a version such as `QUINCE_RELEASE_TAG=v1.0.0`. This requires separately published native assets. Older JavaScript releases do not contain them. This workflow builds and tests artifacts without publishing them.
