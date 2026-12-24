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
| 12–19 | [Typed arrays](../typed_arrays/cases.mjs) | Concatenated big-endian lane bits in hex |
| 20–21 | [Strings](../strings/cases.mjs) | UTF-8 bytes in hex, including embedded NUL |
| 22–25 | [Fixed buffers](../fixed/cases.mjs) | Hex with exact byte counts |
| 26–27 | [Arrays](../arrays/cases.mjs) | JSON arrays of booleans or unsigned integers |
| 28–29 | [JSON](../json_values/cases.mjs) | JSON documents with UTF-8 strings and binary64 numbers |
| 30–35 | [Lexicographic integers](../lexint/README.md) | Big-endian binary64 hex for the reference number |
| 36 | [Dates](../dates/cases.mjs) | Signed decimal Unix milliseconds |
| 37 | [Dynamic values](../dynamic/cases.mjs) | JSON array of tagged tokens for the ten wire types |
| 38 | [Framed values](../frames/cases.mjs) | Decimal integers or UTF-8 text |
| 39–45 | [Addresses](../addresses/cases.mjs) | IP literal, decimal port or family, host and port separated by vertical bars |
| 46–48 | [Records](../records/cases.mjs) | JSON string maps and nested maps |

Both encoders must produce the same bytes. Each decoder consumes the other implementation’s bytes and must agree on the decoded value and cursor. The reference normalizes empty nullable buffers to null and can lose precision for large lexints. For 4294967296–4294967546, upstream lexint bytes fail standalone decoding. The runner verifies matching bytes and rejection on representative inputs.

Blood rejects truncated array buffers before allocating. JavaScript can zero-fill them and advance past the frame. Fixed-width integers that do not fit their field are rejected before writing in Blood. Raw fields have no length prefix and consume the remaining frame, so no truncated-prefix check applies to those fields.

### Compatibility limits

All 48 upstream groups have native tests. JavaScript constructor identity, prototype inheritance, backing-store aliases and exception classes are runtime details. The comparisons use the element bits, key order, decoded values, bounds and cursor positions observable on the wire. Blood uses explicit types for dates, buffers and dynamic values. Null, undefined and sparse slots have the same dynamic tag. Dates earlier than −2^52 milliseconds can lose their sign during JavaScript number conversion. The date codec reproduces those bytes.

Native JSON supports Unicode scalar strings and the Blood standard parser's nesting limit. Dynamic values are limited to 64 nested levels. Blood rejects unknown IP families, invalid IP literals, dotted IPv6 suffixes, out-of-range dates and reads crossing the end of a child frame. The suite also checks impossible container counts, unknown dynamic tags, invalid JSON and truncated input. Passing these fixtures does not establish parity for every JavaScript API outside the mapped groups.

## Adapter contract

- `encode N [N ...]` accepts unsigned decimal integers through 9007199254740991 and writes concatenated raw bytes to stdout.
- `decode COUNT` reads raw bytes on stdin and returns JSON. The handover example yields `{"values":[42,4200,9007199254740991],"offsets":[1,4,13]}`.
- `encode-one FAMILY CODEC VALUE` writes one raw field. `decode-one FAMILY CODEC` reads up to 1 MiB from stdin and returns JSON with a string `value` and numeric byte `offset`. The limit applies only to the test adapter.
- Invalid input must exit with a nonzero status. Signals and timeouts fail the run.

For a new family, export a default function taking the reference module from `../FAMILY/cases.mjs`. Return an array of objects with `name`, `codec`, `values` and `format`. Format both the input argument and the expected decoded value using the same lossless string convention. Use `raw: true` only for unframed data and `rejectDecode: true` for documented reference exceptions. Add the family to `verify.mjs` and route it in `adapter/families.blood`. Keep the library independent of these CLI representations.

To rerun only the cross-language comparisons with an already built adapter and a prepared reference checkout, use `node interop/compact-encoding/runner/verify.mjs "$ref" "$adapter"`.
