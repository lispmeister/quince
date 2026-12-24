# Blood codec adapter

From the Quince workspace root, with the Compact Encoding submodule initialized, run the following to reproduce the handover example.

```sh
out=$(mktemp -d)
blood build uint_adapter.main -o "$out/uint_adapter"
"$out/uint_adapter" encode 42 4200 9007199254740991 > "$out/bytes"
"$out/uint_adapter" decode 3 < "$out/bytes"
```

Expected JSON output

```json
{"values":[42,4200,9007199254740991],"offsets":[1,4,13]}
```

`encode N ...` takes one or more decimal arguments and writes raw bytes to stdout after checking each encoded size. `decode COUNT` reads exactly that many integers from binary stdin and reports the byte position after each value. It accepts wider encodings like the reference JS decoder. A count of zero requires empty stdin.

Arguments to these two uint commands must contain only decimal digits. The uint commands limit inputs, counts and decoded values to 0 through 9007199254740991 for exact comparison with JavaScript numbers. Invalid arguments, unsafe values, truncated records and trailing bytes all produce a nonzero exit status.

For other families use the [single-field commands](../README.md#adapter-contract).
