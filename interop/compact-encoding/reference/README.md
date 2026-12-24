# Compact Encoding JavaScript reference

The reference is [upstream v2.19.0](https://github.com/holepunchto/compact-encoding/tree/3e126b262d07aee3c887668e175291d8ca1b50cb). Use an isolated checkout so the reference remains fixed when the Blood fork advances. From the Quince root, run the following in a shell.

```sh
dir=interop/compact-encoding/reference
ref="$(mktemp -d)/compact-encoding"
git clone --branch v2.19.0 --depth 1 https://github.com/holepunchto/compact-encoding.git "$ref"
(
  set -e
  cd "$ref"
  test "$(git rev-parse HEAD)" = 3e126b262d07aee3c887668e175291d8ca1b50cb
  npm install --ignore-scripts --no-audit --no-fund --no-save --no-package-lock \
    b4a@1.7.5 brittle@3.19.1 prettier@3.10.3 prettier-config-holepunch@1.0.0
  npm test
)
node "$dir/test.mjs" "$ref"
```

On Linux x86-64 with Node v26.15.1 and npm 11.17.0, upstream formatting passed, Brittle passed 48 groups with 250 assertions, and all seven local reference tests passed. Upstream has no lockfile. These direct versions include Quince’s locked `b4a`. The reference scripts require the exact Git revision and unmodified tracked JavaScript and package manifest.

## Unsigned integer fixtures

Regenerate [uint.json](uint.json) using `node "$dir/uint.mjs" generate "$ref" > "$dir/uint.json"`. Each vector concatenates variable-width `uint` encodings. `hex` is the complete byte sequence. `offsets` lists the cursor after each value, starting from byte zero. The final offset is the precomputed total length.

For the Blood-to-JavaScript direction, pipe raw bytes on stdin and pass the expected number of integers. This example uses the 13-byte handover fixture.

```sh
printf '%s' 2afd6810ffffffffffffff1f00 | xxd -r -p | node "$dir/uint.mjs" decode "$ref" 3
# {"values":[42,4200,9007199254740991],"offsets":[1,4,13]}
```

Compare Blood's bytes with `hex` as well as comparing decoded values and offsets. The wrapper rejects truncation, trailing bytes and results outside JavaScript’s safe integer range, and checks that another read fails at the end. The tests exercise every strict prefix of each vector. The [interoperability runner](../runner/README.md) builds the Blood adapter and checks both directions.

## Map of upstream test groups

Ordinals follow [test.js](https://github.com/holepunchto/compact-encoding/blob/3e126b262d07aee3c887668e175291d8ca1b50cb/test.js) in source order. The two range precision tests are separate groups.

| Ordinals | Codec family | Groups in order |
|---|---|---|
| 1–3 | Numeric scalars | uint, int, float64 |
| 4–7 | Big integers | biguint64, bigint64, biguint, bigint |
| 8–11 | Bytes | buffer, arraybuffer, raw, raw uint8array |
| 12–19 | Typed arrays | uint16array, uint32array, int16array, int32array, biguint64array, bigint64array, float32array, float64array |
| 20–21 | Text | string, raw string |
| 22–25 | Fixed buffers | fixed32, fixed64, fixed n, error for incorrect buffer sizes when encoding fixed-length buffers |
| 26–27 | Arrays | array, raw array |
| 28–29 | JSON | json, raw json |
| 30–35 | Lexicographic integers | lexint: big numbers, lexint: range precision, lexint: range precision, lexint: small numbers, lexint: throws, lexint: unpack |
| 36–38 | Date, dynamic values and framing | date, any, framed |
| 39–45 | Network addresses | port, ipv4, ipv4 + port, ipv6, ipv6 + port, dual ip, dual ip + port |
| 46–48 | Records | record, record - nested, stringRecord |
