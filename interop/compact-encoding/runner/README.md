# Compact Encoding interoperability

With the Quince submodules initialized, run from the project root.

```sh
interop/compact-encoding/runner/run.sh
```

Use Bash, Git, Node.js 22.12 or newer, npm and the latest stable Blood compiler. The script needs access to npm or a populated npm cache. It builds the local Blood adapter against `deps/compact-encoding` and runs the JavaScript suite in a disposable clone checked out at the exact [reference revision](../reference/README.md). If a shallow submodule lacks that revision, pass a local repository that contains it as the sole argument. The runner removes its clone and binary on exit.

The uint suite checks that the JavaScript fixture generator reproduces the committed bytes. It then encodes each sequence independently in both languages and compares the byte count and exact bytes. Each decoder reads the other encoder’s output and reports the decoded values and the byte cursor after every integer. The runner also tests every truncated prefix, an empty sequence, trailing bytes, an unsafe integer and invalid adapter arguments. Crashes and timeouts fail the run.

## Coverage

Ordinals follow the [upstream inventory](../reference/README.md#map-of-upstream-test-groups). Each family runs the pinned JavaScript implementation and the native Blood build independently.

| Groups | Family | Adapter value format |
|---|---|---|
| 1 | [Unsigned sequences](../reference/uint.json) | Safe decimal integers |
| 2 | [Signed and fixed-width integers](../integers/cases.mjs) | Decimal, exact after ZigZag |
| 3 | [Floating-point values](../floats/cases.mjs) | Big-endian IEEE 754 hex preserves signed zero and NaN |
| 4–7 | [Big integers](../big_numbers/cases.mjs) | Full decimal strings, including multi-limb magnitudes |
| 8–11 | [Buffers](../buffers/cases.mjs) | Hex or the literal `null` |
| 20–21 | [Strings](../strings/cases.mjs) | UTF-8 bytes in hex, including embedded NUL |
| 22–25 | [Fixed buffers](../fixed/cases.mjs) | Hex with exact byte counts |
| 30–35 | [Lexicographic integers](../lexint/README.md) | Big-endian binary64 hex for the reference number |

Both encoders must produce the same bytes. Each decoder consumes the other implementation’s bytes and must agree on the decoded value and cursor. The reference normalizes empty nullable buffers to null and can lose precision for large lexints. For 4294967296–4294967546, upstream lexint bytes fail standalone decoding. The runner verifies matching bytes and rejection on representative inputs.

Blood rejects truncated array buffers before allocating. JavaScript can zero-fill them and advance past the frame. Fixed-width integers that do not fit their field are rejected before writing in Blood. Raw fields have no length prefix and consume the remaining frame, so no truncated-prefix check applies to those fields.

## Adapter contract

- `encode N [N ...]` accepts unsigned decimal integers through 9007199254740991 and writes concatenated raw bytes to stdout.
- `decode COUNT` reads raw bytes on stdin and returns JSON. The handover example yields `{"values":[42,4200,9007199254740991],"offsets":[1,4,13]}`.
- `encode-one FAMILY CODEC VALUE` writes one raw field. `decode-one FAMILY CODEC` reads up to 1 MiB from stdin and returns JSON with a string `value` and numeric byte `offset`. The limit applies only to the test adapter.
- Invalid input must exit with a nonzero status. Signals and timeouts fail the run.

For a new family, export a default function taking the reference module from `../FAMILY/cases.mjs`. Return an array of objects with `name`, `codec`, `values` and `format`. Format both the input argument and the expected decoded value using the same lossless string convention. Use `raw: true` only for unframed data and `rejectDecode: true` for documented reference exceptions. Add the family to `verify.mjs` and route it in `adapter/families.blood`. Keep the library independent of these CLI representations.

To rerun only the cross-language comparisons with an already built adapter and a prepared reference checkout, use `node interop/compact-encoding/runner/verify.mjs "$ref" "$adapter"`.
