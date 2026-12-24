# Compact Encoding uint interoperability

With the Quince submodules initialized, run from the project root.

```sh
interop/compact-encoding/runner/run.sh
```

Use Bash, Git, Node.js 22.12 or newer, npm and the latest stable Blood compiler. The script needs access to npm or a populated npm cache. It builds the local Blood adapter against `deps/compact-encoding` and runs the JavaScript suite in a disposable clone checked out at the exact [reference revision](../reference/README.md). If a shallow submodule lacks that revision, pass a local repository that contains it as the sole argument. The runner removes its clone and binary on exit.

The runner checks that the JavaScript fixture generator reproduces the committed bytes. It then encodes each sequence independently in both languages and compares the byte count and exact bytes. Each decoder reads the other encoder’s output and reports the decoded values and the byte cursor after every integer. The runner also tests every truncated prefix, an empty sequence, trailing bytes, an unsafe integer and invalid adapter arguments. Crashes and timeouts fail the run.

## Adapter contract

- `encode N [N ...]` accepts unsigned decimal integers through 9007199254740991 and writes concatenated raw bytes to stdout.
- `decode COUNT` reads raw bytes on stdin and returns JSON. The handover example yields `{"values":[42,4200,9007199254740991],"offsets":[1,4,13]}`.
- Invalid input must exit with a nonzero status. The comparison covers JavaScript safe integers. Larger native integers require separate native tests.

To rerun only the cross-language comparisons with an already built adapter and a prepared reference checkout, use `node interop/compact-encoding/runner/verify.mjs "$ref" "$adapter"`.
