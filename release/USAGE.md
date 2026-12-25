# Quince native build

The executable in `bin/quince` runs without a JavaScript runtime. Keep the included licenses and notices with any copy you distribute. The archive is experimental. Use disposable accounts and test data pending an independent security review. Mail and keys are stored locally in plaintext.

## First account

From the extracted `quince` directory, verify the files, create a fresh account and save the [local example](config.example.json).

```sh
shasum -a 256 -c SHA256SUMS
export PATH="$PWD/bin:$PATH"
quince --help
quince ./.quince/alice init
quince ./.quince/alice configure config.example.json
quince ./.quince/alice run
```

The example starts local SMTP, POP3 and HTTP on IPv4 loopback with username `alice`. Read `quince ./.quince/alice token` in a private terminal for the password or HTTP bearer credential. Never expose these plaintext ports. The default configuration leaves network delivery off.

## Exchange mail and files

Stop `run` before changing settings. Follow the [private bootstrap example](app/README.md#host-a-private-bootstrap-node) to start two accounts and a private seed on loopback. Replace `./quince` in the source guide with `quince` from the PATH above. Wait for registration before testing delivery. Inspect `queue --all` for blocked jobs and `transfers --all` for verified bytes and receipt status.

- [Account configuration, routes and identity backup](app/README.md)
- [Grants, introductions, presence and optional directory](docs/native-peers.md)
- [Selecting, resuming and verifying files](docs/native-files.md)
- [SMTP, POP3, HTTP, typed replies, search and events](agent/README.md)
- [Mail formats](mail/README.md) and [private storage](storage/README.md)

`MANIFEST.txt` records the platform, Quince and dependency revisions, compiler and standard library hashes, and executable checksum. Verify the archive's origin independently. Preserve the account directory and use a separate native account from any legacy JavaScript installation.
