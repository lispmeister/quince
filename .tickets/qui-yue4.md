---
id: qui-yue4
status: closed
deps: []
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Validate local Blood dependency resolution

Use disposable repos to model a Quince workspace consuming a flat deps/ library submodule. Record results in this ticket. Leave real manifests and submodule pins to the integration owner.

## Acceptance Criteria

Verify standalone library tests and consumer build from a clean clone on latest stable Blood. Document manifests, lockfile behavior and exact commands or a reproducible blocker.

## Notes

**2026-12-24T08:07:53Z**

Confirmed on Linux x86-64 with Blood 0.0.22 (#22a8a91f, current according to `blood update --check`), Clang 23.1.7 and Git 2.98.0. Standalone and recursive clones each passed 1/1 VM tests, 1/1 native tests, checking and linting. The consumer printed `hello from compact_encoding` with a clean Git tree. The library used the default `blood new --lib` manifest with name `compact_encoding` and version `0.1.0`.

Use an explicit workspace member for the submodule and resolve `.Path` relative to the consumer manifest. `blood pkg why compact_encoding` reported `workspace (deps/compact-encoding)`. The build required no lockfile. Explicit `blood pkg lock --offline` produced `Lock { deps: [] }`. Editing local library source changed the rebuilt binary output while the lockfile remained byte-identical. Git records the pin, so check the gitlink and a clean submodule tree in CI. This experiment used only local workspace members.

To reproduce, run in a subshell with Git identity configured. Only the disposable clone is edited. The file protocol exception applies to these local test repositories only.

```sh
(
set -eu
cd "$(mktemp -d)"
blood new lib --name compact_encoding --lib
git -C lib init -q -b blood-port
git -C lib add .
git -C lib commit -qm lib
git clone -q lib solo
(cd solo && blood test && blood test --engine native && blood check && blood lint)
git init -q -b blood-rewrite root
cd root
git -c protocol.file.allow=always submodule add -q -b blood-port ../lib deps/compact-encoding
echo '.blood/' > .gitignore
echo 'Workspace { members: ["app", "deps/compact-encoding"] }' > workspace.blood
mkdir app
cat > app/package.blood <<'APP'
Package {
    name: "app"
    entry: "app.main"
    deps: [Dep { name: "compact_encoding", source: .Path { path: "../deps/compact-encoding" } }]
}
APP
cat > app/main.blood <<'APP'
namespace app
pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    std.sys.Stdio.write_out(compact_encoding.greet())?
}
APP
git add .
git commit -qm workspace
cd ..
git -c protocol.file.allow=always clone -q --recurse-submodules root fresh
cd fresh
test "$(git -C deps/compact-encoding rev-parse HEAD)" = "$(git rev-parse HEAD:deps/compact-encoding)"
blood test
blood test --engine native
blood check
blood lint
blood build app.main -o ../demo
../demo
test "$(../demo)" = 'hello from compact_encoding'
test -z "$(git status --porcelain)"
blood pkg why compact_encoding
blood pkg lock --offline
cat package.lock
cp -f package.lock ../before
sed -i 's/hello from/hello again from/g' deps/compact-encoding/lib.blood
blood pkg lock --offline
cmp ../before package.lock
blood build app.main -o ../demo2
test "$(../demo2)" = 'hello again from compact_encoding'
git status --short
)
```
