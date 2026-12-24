# Quince native build

This experimental build contains one native executable in `bin/quince`. It runs without a JavaScript runtime. Keep the included licenses and notices with any copy you distribute. See [the CLI guide](app/README.md), [storage details](storage/README.md) [agent interface](agent/README.md) and [file transfer guide](docs/native-files.md).

Use a disposable private directory. The account contains plaintext mail and keys, and the cryptography has no independent production security review. Do not point the native program at an existing JavaScript account.

```sh
./bin/quince ./test-account init
./bin/quince ./test-account inbox
```

For a private network, follow [the bootstrap example](app/README.md#host-a-private-bootstrap-node). Use `./bin/quince` for the commands in the guide.

The archive includes `MANIFEST.txt` with the platform, Quince and dependency revisions, compiler and standard library hashes, and the binary checksum. From the extracted `quince` directory, run `shasum -a 256 -c SHA256SUMS` to check the contents.
