# Native release checks

The two supported targets are Linux x86-64 (`linux-x86_64`) and macOS ARM64 (`macos-arm64`). Build on the target architecture. The [Blood workflow](../.github/workflows/blood.yml) checks a recursive checkout, verifies the latest stable Blood archive and runs the native and interoperability tests. The retained [JavaScript workflow](../.github/workflows/ci.yml) tests the original application on its existing branches. Neither workflow publishes a GitHub Release.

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
blood build quince.main --release -o "$work/quince"
release/package.sh "$work/quince" "$work/artifacts"
release/smoke.sh "$work"/artifacts/quince-*.tar.gz
```

The optional third argument to `package.sh` asserts the expected target, as used in CI. The script checks the host and executable architecture. It copies the binary, CLI documentation, Quince license, Blood notices and all submodule licenses and notices, including companion `LICENSE-*` files. The archive's `MANIFEST.txt` records the commit, working-tree state, Git submodule index pins and checked-out commits, toolchain version, compiler and standard library hashes, Clang version and executable hash. A modified checkout is labeled `modified`. Use a clean, matching checkout and the tested binary for distribution.

The output consists of `quince-PLATFORM.tar.gz` and its adjacent `.tar.gz.sha256` sidecar. Each archive contains per-file `SHA256SUMS`. The smoke test checks the installed binary and license files, rejects a corrupt update and verifies that a stored identity survives restart. Two loopback accounts exchange signed mail directly and by key through a [private bootstrap node](../app/README.md#host-a-private-bootstrap-node). All three processes run the installed binary with a temporary home and a PATH with no JavaScript runtime. No external peers or account data are needed.

## Install from a local artifact

Keep the archive and checksum together. On Linux x86-64, for example, run

```sh
./install.sh /path/to/quince-linux-x86_64.tar.gz
~/.local/bin/quince ./my-account init
```

For macOS ARM64 use `quince-macos-arm64.tar.gz`. Set `QUINCE_INSTALL_DIR` to change the destination. The installer replaces the executable only after verifying the archive digest, expected platform and binary digest. It leaves existing accounts untouched. The optional `QUINCE_SHA256` variable pins the lowercase archive digest from an independent trusted source. A checksum downloaded alongside an archive detects corruption but cannot authenticate its origin.

When no local path is given, `install.sh` requests the matching native archive and sidecar from the latest GitHub release or a version such as `QUINCE_RELEASE_TAG=v1.0.0`. This requires separately published native assets. Older JavaScript releases do not contain them. This workflow builds and tests artifacts without publishing them.
