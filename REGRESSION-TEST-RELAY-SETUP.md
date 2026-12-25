# Quince relay regression setup

Use this runbook to repeat the relay tests on `blood-rewrite`.
The SSH aliases, username, LAN addresses and toolchain directory below
are examples. Substitute the corresponding values for your own lab.

**Leave relay-host's relay stopped, disabled at boot and without client grants.**
The router rules can remain in place. The installed relay keeps its identity
between runs. The mailbox accounts, driver keys and exe.dev VM are disposable.

| Where | Role |
| --- | --- |
| `workstation` | Linux x86-64 workstation on the LAN. Builds Quince, controls the VM and runs a client. |
| `relay-host` | Linux ARM64 on the same LAN. Hosts the two-slot Quince blind relay. A separate disposable mailbox can also run here. |
| LAN router | Forwards public IPv4 UDP to relay-host. LAN clients also reach the public address through NAT loopback. |
| Fresh exe.dev VM | Independent Internet connection for testing inbound UDP. Two accounts on this one VM can also exercise fallback through relay-host. |

Public HyperDHT provides discovery. We run **no HyperDHT bootstrap node**.
Quince tries direct delivery first. Its optional blind relay forwards
encrypted traffic for approved peers. A working relay still needs discovery
for normal mail, and each mailbox must separately approve its peer.
See [how the relay works](docs/relay-pilot.md).

## Repeat a regression with the installed relay

1. [Check the router and relay-host](#check-the-router-and-relay-host) and [build the binaries](#build-the-test-binaries).
   [Recreate the service](#recreate-the-service) only on a fresh host.
2. [Verify the public settings](#refresh-the-client-settings) and [provision the VM](#provision-the-external-peer).
3. [Run direct controls](#direct-controls), [start the relay](#start-the-relay-and-distribute-its-public-settings)
   and [check all four UDP forwards](#verify-all-four-forwards).
4. [Test automatic fallback](#verify-automatic-fallback-and-resumption) and
   [clean up](#clean-up) on success or failure. Compare [previous results](#interpreting-a-regression).

Public tests are opt-in. Use only disposable keys and synthetic data.
Other nodes can observe public keys and UDP mappings. The relay sees
addresses, traffic volume and timing. Keep keys, tokens, live addresses
and mail out of Git and logs. Blood is pre-alpha. Use this rig for testing.

## Check the router and relay-host

From `workstation`, connect over the existing SSH alias as `tester`. The example
LAN is `192.168.50.0/24`. Confirm the current interface and gateway first.

```sh
ssh relay-host 'ip -4 route show default && ip -4 -brief address show dev wlan0'
ssh relay-host 'cd ~/projects/quince-relay && sha256sum -c SHA256SUMS && ./quince ./account contacts'
ssh relay-host 'systemctl --user show quince-relay -p ActiveState -p UnitFileState -p NRestarts'
ssh relay-host "ss -H -uan '( sport >= :41500 and sport <= :41504 )'"
```

Expect `quince: OK`, an empty grant list, `inactive`, `disabled` and no
matching sockets. Resolve unexpected activity before using this rig.
The [installed unit](#recreate-the-service) binds to one LAN address.

1. Open the router administration page from the LAN at `192.168.50.1`.
   In DHCP, reserve `192.168.50.20` for **relay-host's Wi-Fi interface** (`wlan0`).
   Check the lease against the route above. Avoid the USB or VPN address.
2. In NAT/PAT, select relay-host as the destination and UDP as the protocol.
   Keep the external and internal port numbers identical. If the interface
   cannot map a range one-to-one, create four individual relay rules.
3. Check that the host firewall allows the chosen UDP ports on `wlan0`
   from the test networks. No router administration, SSH, SMTP, POP3 or
   HTTP port needs forwarding. Leave TCP 2525, 1110 and 8080 on loopback.
4. Read the current **public IPv4** from the router WAN status. Compare
   it with the address observed outside the LAN. A private or shared WAN
   address can mean another layer of NAT needs forwarding. The tested
   Quince endpoint accepts numeric IPv4. No IPv6 rule was used.

| External UDP | Internal destination | Purpose |
| ---: | --- | --- |
| 41501 | `192.168.50.20:41501` | Slot 1, non-owner port |
| 41502 | `192.168.50.20:41502` | Slot 1, token owner |
| 41503 | `192.168.50.20:41503` | Slot 2, non-owner port |
| 41504 | `192.168.50.20:41504` | Slot 2, token owner |
| 41500 | `192.168.50.20:41500` | Optional separate direct mailbox test |

If relay-host's LAN address changes, update the reservation, forwarding targets
and service bind together. If the ISP changes the public IPv4, update
`relay.json` and the clients. The authoritative client settings live on relay-host.
[Refresh the client settings](#refresh-the-client-settings) before testing.

## Build the test binaries

Run the workstation blocks in one Bash shell from the repository root.
Keep it open through cleanup. Use a clean checkout of the intended commit
and its pinned submodules. Local commits can be ahead of the remote.
The only test programs are the Blood-built `quince` and `quince-e2e`.
Use Bash for the command blocks. Provisioning also uses Git, SSH, `jq`,
the GitHub CLI (`gh`), Clang and GNU build tools. Record the paths printed
below for terminals that do not inherit the original shell variables.
On a new workstation install [Blood](https://github.com/anomalyco/blood)
with its matching standard library first. The examples assume the
workstation user has a `~/projects` directory.

```sh
umask 077
set -o pipefail
rig=$(mktemp -d "$HOME/projects/quince-test.XXXXXXXX")
printf 'Workstation test directory is %s\n' "$rig"
git rev-parse HEAD
git submodule update --init --recursive
git submodule status --recursive
blood update
blood --version
clang --version
blood test --engine native
blood test --engine vm
blood check
blood lint
```

Use the [latest stable Blood release](QUINCE-BLOOD-PLAN-002.md), check
daily and keep the compiler, standard library and Blood skill together.
Record the resolved version, revision and architecture. The December 2026
baseline used Blood 0.0.23. Stop on errors or mismatched submodule pins.

### Workstation build and offline checks

```sh
release/build.sh "$rig/quince"
blood build quince_e2e.main -o "$rig/quince-e2e"
(
  cd "$rig" &&
  sha256sum quince quince-e2e > SHA256SUMS &&
  ./quince --help >/dev/null &&
  ./quince-e2e ./quince --relay-pool &&
  ./quince-e2e ./quince --pair-local 20 &&
  ./quince-e2e ./quince 64
)
```

`--relay-pool` checks both encrypted pairs, revocation, conflicts and
port reuse on loopback. `--pair-local` exercises the mail and file sequence
using a private seed. Neither proves public reachability. The last command
runs the [offline integration suite](e2e/README.md) with a 64 MiB file.

### ARM64 build on relay-host

For a relay-only check, the installed `~/projects/quince-relay/quince`
is sufficient on relay-host. For the two-machine LAN trial build **both** binaries
in a fresh directory on relay-host. Keep the driver outside the service account.

The test relay runs Debian 13 on `aarch64`. Its earlier development directory
`~/projects/quince-blood.EXAMPLE` contains a working private Clang 19
and `env.sh`, which also selects an older Blood. Use that environment for
Clang, then prepend the current Blood directory. On a replacement host,
install Clang 16 or newer, the native linker and libc development files,
and set `BLOOD_CC` to the Clang executable. Use `BLOOD_CPU=generic` on relay-host.

On workstation, export only the tracked Blood sources from the selected
commits. A plain top-level `git archive` omits submodule contents. This
snapshot excludes uncommitted edits. For a published revision a recursive
checkout of that same commit works too.

```sh
mkdir "$rig/src"
git archive HEAD -- '*.blood' | tar -xf - -C "$rig/src"
for dep in deps/*; do
  pin=$(git rev-parse "HEAD:$dep")
  test "$(git -C "$dep" rev-parse HEAD)" = "$pin" || exit 1
  git -C "$dep" archive --prefix="$dep/" "$pin" -- '*.blood' |
    tar -xf - -C "$rig/src"
done
arm=$(ssh relay-host 'umask 077 && mktemp -d "$HOME/projects/quince-test.XXXXXXXX"')
printf 'ARM test directory on relay-host is %s\n' "$arm"
tar -C "$rig" -czf - src | ssh relay-host "tar -xzf - -C '$arm'"
```

Fetch the matching ARM64 compiler on workstation using the same release
and checksum scheme as [CI](.github/workflows/blood.yml). Check that
the tag matches `blood --version`. Leave the existing toolchain untouched.

```sh
tag=$(gh api repos/anomalyco/blood/releases/latest --jq .tag_name)
archive="blood-${tag#v}-linux-arm64.tar.gz"
mkdir "$rig/compiler"
(
  cd "$rig/compiler" &&
  gh release download "$tag" --repo anomalyco/blood -p "$archive" -p SHA256SUMS.txt &&
  awk -v file="$archive" '$2 == file' SHA256SUMS.txt > checksum &&
  sha256sum -c checksum &&
  scp "$archive" checksum "relay-host:$arm/"
)
ssh relay-host "cd '$arm' && sha256sum -c checksum && mkdir blood &&
  tar -xzf '$archive' -C blood && test -s blood/std-store/sysroot.k2"
```

In a shell on **relay-host** set `arm` to the absolute path printed above.
On a fresh system with system Clang, replace the `. .../env.sh` line
with `export BLOOD_CC=$(command -v clang)`.

```sh
arm=/home/tester/projects/quince-test.REPLACE_ME
. "$HOME/projects/quince-blood.EXAMPLE/env.sh"
export PATH="$arm/blood:$PATH" BLOOD_CPU=generic
cd "$arm/src"
blood --version
"$BLOOD_CC" --version
blood build quince.main --release -o "$arm/quince"
blood build quince_e2e.main -o "$arm/quince-e2e"
cd "$arm"
sha256sum quince quince-e2e > SHA256SUMS
sha256sum -c SHA256SUMS
./quince-e2e ./quince --relay-pool
```

The x86-64 release packaging script does not target Linux ARM64. Use
the native `blood build` commands above. Keep the installed relay version
unless the test calls for replacing it. For an explicit update stop the
unit, retain the previous executable and checksum for rollback, replace
only `quince` with the verified ARM binary and regenerate `SHA256SUMS`
in the service directory. Preserve `account/` and its public key.

## Recreate the service

**Skip this section on the existing relay-host.** This is the tested per-user
unit for `tester`. The [generic system service](docs/quince-relay.service)
uses different paths and a separate system user. The temporary
`quince-relay-pilot` unit and private tunnel from earlier experiments are
unnecessary. Relay-host already has `Linger=yes` for its user manager. That
setting is independent of enabling the relay at boot.

On a fresh relay-host, after the ARM build and with `arm` still set, create
a dedicated identity once. Only proceed if the directory and unit are
absent. Reinitializing with a new identity would require repinning every
client. Keep `account/` private on relay-host.

```sh
umask 077
test ! -e "$HOME/.config/systemd/user/quince-relay.service" || exit 1
cd "$HOME/projects" || exit 1
mkdir -m 700 quince-relay && cd quince-relay || exit 1
install -m 700 "$arm/quince" ./quince
sha256sum quince > SHA256SUMS
./quince ./account init > relay.pub
cat > quince-relay.service <<'UNIT'
[Unit]
Description=Quince two-slot blind relay
ConditionPathExists=%h/projects/quince-relay/account/id
ConditionPathExists=%h/projects/quince-relay/account/id_pub

[Service]
Type=exec
ExecStart=%h/projects/quince-relay/quince %h/projects/quince-relay/account relay-serve 192.168.50.20 41501 41502 2
UMask=0077
NoNewPrivileges=yes
PrivateUsers=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=tmpfs
BindReadOnlyPaths=%h/projects/quince-relay/quince
BindPaths=%h/projects/quince-relay/account
ReadWritePaths=%h/projects/quince-relay/account
LimitCORE=0
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
UNIT
mkdir -p "$HOME/.config/systemd/user"
install -m 600 quince-relay.service "$HOME/.config/systemd/user/"
systemd-analyze --user verify "$HOME/.config/systemd/user/quince-relay.service"
systemctl --user daemon-reload
systemctl --user show quince-relay -p ActiveState -p UnitFileState
```

Keep the service disabled. If a replacement machine rejects the sandbox,
check user namespace support and the user journal before starting a trial.

## Refresh the client settings

On workstation, inspect the current public **client** snippet over SSH. On
a fresh install, only `relay.pub` exists until the next block runs. Check
the key against `relay.pub` and the address against the router. The
existing relay-host also has `~/projects/quince-relay/README.md` for operators.

```sh
ssh relay-host 'cd ~/projects/quince-relay && cat relay.pub && { test ! -f relay.json || cat relay.json; }'
```

Only for initial setup or a changed WAN address, run this in the
workstation shell. Supply the verified current address. Keep the saved
relay key unchanged.

```sh
read -r -p 'Current router public IPv4? ' wan
pin=$(ssh relay-host 'cat ~/projects/quince-relay/relay.pub')
jq -nce --arg host "$wan" --arg key "$pin" '
  select(($key | test("^[0-9a-f]{64}$")) and
         ($host | split(".") | length == 4 and
          all(.[]; test("^[0-9]{1,3}$") and tonumber < 256)))
  | {relay:{host:$host,publicKey:$key,port:41501,ownerPort:41502,slots:2}}' |
  ssh relay-host 'cd ~/projects/quince-relay && umask 077 &&
    cat > relay.json.new && test -s relay.json.new && mv relay.json.new relay.json'
```

For normal mailboxes, stop the mailbox service, merge the outer `relay`
object from `relay.json` into the existing complete configuration, apply
it with `quince ROOT configure FILE` and restart `quince ROOT run`.
`configure` replaces all settings. For [public discovery](app/README.md#use-public-hyperdht)
set `publicDht` to true, leave `bootstrap` and `allowedHosts` empty and
bind UDP to a reachable interface. Keep mailbox grants separate. The
test driver creates its own accounts and needs only the **inner** object.

## Provision the external peer

The workstation needs SSH access to exe.dev. Follow the
[exe.dev procedure](README.md#test-features-on-exedev).
Record the new VM name immediately for [cleanup](#clean-up). Use the same
shell with `rig` set. Do not copy an account, SSH key, token or real mail
to the VM. Leave SSH agent forwarding off.

```sh
vm=$(ssh -o ForwardAgent=no exe.dev new --no-email --json | jq -er '.vm_name')
printf '%s\n' "$vm" > "$rig/vm-name"
host="$vm.exe.xyz"
printf 'External test host is %s\n' "$host"
ssh -o ForwardAgent=no "$host" 'test "$(uname -sm)" = "Linux x86_64" && getconf GNU_LIBC_VERSION && mkdir -m 700 quince-test'
objdump -T "$rig/quince" "$rig/quince-e2e" | grep -oE 'GLIBC_[0-9.]+' | sort -Vu | tail -1
```

### Match the VM runtime

Check for Linux x86-64 and compatible glibc before copying. The Arch
build required `GLIBC_2.42` for `cfgetispeed` and `cfgetospeed`. Our Ubuntu
24.04 VM had glibc 2.39. Both binaries failed at startup despite matching
SHA-256 digests. Leave the VM's system libc intact.

Build both executables on a matching Linux distribution, or use a
compatible x86-64 sysroot on workstation as in the pilot. The pilot used
the disposable VM's Ubuntu system libraries and GCC development files
in a private directory. For a trusted Ubuntu 24.04 VM with the development
files installed, the following copies the headers, compiler support files
and libraries into a fresh sysroot. Run as an ordinary user. Skip this
copy if you already have a compatible sysroot.

```sh
sysroot="$rig/ubuntu"
mkdir -m 700 "$sysroot" &&
  ssh -o ForwardAgent=no "$host" 'cd / &&
    test -f usr/lib/x86_64-linux-gnu/libc.so &&
    tar -czf - usr/include usr/lib/gcc/x86_64-linux-gnu usr/lib/x86_64-linux-gnu usr/lib64 lib lib64' |
  tar -xzf - --no-same-owner -C "$sysroot"
```

Check that the copy succeeded. In a separate subshell use this Clang
wrapper for both builds from the repository root.

```sh
cat > "$rig/clang-ubuntu" <<'WRAPPER'
#!/bin/sh
exec /usr/bin/clang --sysroot="$QUINCE_SYSROOT" --gcc-toolchain="$QUINCE_SYSROOT/usr" "$@"
WRAPPER
chmod 700 "$rig/clang-ubuntu"
(
  export QUINCE_SYSROOT="$sysroot" BLOOD_CC="$rig/clang-ubuntu"
  release/build.sh "$rig/quince" &&
  blood build quince_e2e.main -o "$rig/quince-e2e" &&
  cd "$rig" && sha256sum quince quince-e2e > SHA256SUMS
)
```

Recheck the symbol versions, then transfer just the two executables.
Run the startup tests on the VM even when the version comparison passes.

```sh
(
  cd "$rig" &&
  sha256sum -c SHA256SUMS &&
  scp -o ForwardAgent=no quince quince-e2e "$host:quince-test/" &&
  ssh -o ForwardAgent=no "$host" 'cd quince-test && sha256sum -c -' < SHA256SUMS
)
ssh -o ForwardAgent=no "$host" 'cd quince-test && ./quince --help >/dev/null && ./quince-e2e ./quince --relay-pool'
```

## Run the tests

Use separate terminals for the relay operator and each interactive driver.
Run one trial at a time. Set the working directory to `"$rig"` on
workstation, `"$arm"` for the separate driver on relay-host and `~/quince-test`
on the VM. Open VM terminals via `ssh -o ForwardAgent=no "$host"`.
Keep the original workstation shell for orchestration and cleanup.

### Direct controls

From workstation, with the installed relay still stopped, run the following
in the orchestration shell. The public bootstrap probe sends queries
without publishing a mailbox. The file test announces disposable accounts.
SSH coordinates startup and public keys. Quince carries the file data.

```sh
unset QUINCE_TEST_RELAY QUINCE_TEST_SEED_PORT QUINCE_TEST_OTHER
ssh -o ForwardAgent=no "$host" 'cd quince-test && ./quince-e2e ./quince --public'
"$rig/quince-e2e" "$rig/quince" --pair-ssh "$host" 20
```

Expect bootstrap replies and two file-test `PASS` lines. To test signed
mail and a reply separately, run `./quince-e2e ./quince --pair` on relay-host
and the VM. Enter each disposable **public** key at the opposite prompt.
Require both exits to be zero. These discovery tests use ephemeral ports.

**Optional fixed UDP 41500 test.** On relay-host and the VM run
`./quince ./direct-test init` in their separate test directories. Exchange
only public keys and run `./quince ./direct-test allow OTHER_PUBLIC_KEY` on
each side. Use the actual peer key in place of each placeholder.

1. On relay-host, run `./quince ./direct-test receive 192.168.50.20 41500` and
   wait for `41500`. This listener handles one transaction.
2. On the VM, run `./quince ./direct-test send MAILBOX_TEST_KEY PUBLIC_IPV4 41500 WAN "Synthetic test"`.
3. Require both exits to be zero. On relay-host, use `./quince ./direct-test inbox`
   and `./quince ./direct-test read MESSAGE_ID` to verify the signature
   header and body. Revoke each grant with `disallow OTHER_PUBLIC_KEY`.
   Retire the test directories at cleanup. This bypasses discovery and
   checks the dedicated UDP rule independently.

### Start the relay and distribute its public settings

In a dedicated shell **on relay-host**, keep this working directory for grant
changes. Use the user manager as `tester`. Do not enable the unit.

```sh
cd ~/projects/quince-relay
sha256sum -c SHA256SUMS
./quince ./account contacts
systemctl --user start quince-relay
systemctl --user status quince-relay --no-pager
ss -H -lun '( sport >= :41501 and sport <= :41504 )'
journalctl --user -u quince-relay --since '2 minutes ago' --no-pager
```

Expect four sockets on `192.168.50.20` and the readiness line
`41501 41502 2`. On relay-host, if the user journal is empty, the system journal
is available with `sudo -n journalctl _SYSTEMD_USER_UNIT=quince-relay.service --since '5 minutes ago'`.
A listening socket alone cannot confirm the NAT rule.

On workstation extract only the public relay settings. Check the key against
the trusted relay identity before distributing them. Skip the final line
if you did not prepare a separate ARM driver.

```sh
ssh relay-host 'cat ~/projects/quince-relay/relay.json' | jq -ce '.relay' > "$rig/relay-test.json"
scp -o ForwardAgent=no "$rig/relay-test.json" "$host:quince-test/"
scp "$rig/relay-test.json" "relay-host:$arm/"
```

In each driver terminal using the relay, load the settings from its test
directory.

```sh
unset QUINCE_TEST_SEED_PORT QUINCE_TEST_OTHER
export QUINCE_TEST_RELAY="$(cat relay-test.json)"
```

### Verify all four forwards

Run `./quince-e2e ./quince --relay-wan` on the VM. It prints four fresh
public keys and pauses. For **each** verified key run the following
in the relay operator's terminal on relay-host, pasting one key at the prompt.

```sh
read -r -p 'Disposable public key to grant? ' key
./quince ./account allow "$key"
```

Check `./quince ./account contacts`, then type `ready` in the driver.
Expect `PASS two simultaneous encrypted pairs on UDP 41501 through 41504`
and exit 0. Both pairs must be connected at once, with distinct payloads
verified both ways. This check always uses the specified relay and does
not contact public HyperDHT.

Revoke **each** of the four keys on relay-host even if the test failed. Check
that the grant list is empty before the next trial.

```sh
read -r -p 'Disposable public key to revoke? ' key
./quince ./account disallow "$key"
./quince ./account contacts
```

Repeat the same procedure with the driver on workstation and **new keys**,
keeping the public IPv4. A pass here confirms NAT loopback. A failure only
inside the LAN points to a different problem from broken WAN forwarding.

### Verify automatic fallback and resumption

| Trial | Driver terminals | Run in both terminals |
| --- | --- | --- |
| LAN via the public address | One on workstation, one on relay-host | `./quince-e2e ./quince --pair-files 20` |
| External round trip via relay-host | Two independent shells on the same VM | `./quince-e2e ./quince --pair-files 4` |

1. Set `QUINCE_TEST_RELAY` in both terminals as above. Start both drivers.
   Each creates an isolated account. Pause at the key prompts.
2. Grant both printed keys on relay-host exactly as above. Enter the opposite
   public key at each driver prompt. No `ready` line is needed here.
3. Let both finish. Record the two exits, `PASS` lines, interruption point,
   direct and relay session counts **including the pre-restart report**,
   and both receipt times in the `tk` ticket. Revoke the two grants on
   relay-host before starting the next trial.
4. Require valid signed SMTP and POP3 offers, matching bytes in both
   directions, concurrent mail, two receipts and two zero exits. The driver
   revokes mailbox access after at least 1 MiB, checks that the unpublished
   checkpoint survives restart, grants access again and resumes. The
   relay grants must stay in place until the trial ends.

At least one outbound relay session and corresponding `forwarded` counts
in relay-host's journal establish fallback. All-direct delivery is inconclusive
for this check. `--pair-ssh` is direct-only. `--public-delivery` can use a
local relay. Neither replaces the two tests above.

## Clean up

Let drivers shut down normally so they can request withdrawal. Public
records can remain cached until expiry. On failure stop the test service
first if a connection must close immediately. Revoking a grant blocks
new connections. On relay-host, remove every remaining **test** grant with
`disallow` and stop any separate one-shot mailbox listener.

```sh
cd ~/projects/quince-relay
systemctl --user stop quince-relay
./quince ./account contacts
systemctl --user show quince-relay -p ActiveState -p UnitFileState -p NRestarts
ss -H -uan '( sport >= :41500 and sport <= :41504 )'
sha256sum -c SHA256SUMS
```

Confirm no grants, no sockets, `inactive` and `disabled`. Preserve the
relay directory, private identity, local runbook, client settings and unit.
The router rules are managed separately by the operator.

From the original workstation shell delete **only** the VM created for this
run, even after a failed upload or test. If the shell was lost, recover
the exact name from this run's `vm-name` file before proceeding.

```sh
test -n "$vm" && test "$vm" = "$(cat "$rig/vm-name")" &&
  ssh -o ForwardAgent=no exe.dev rm "$vm" --json &&
  ssh -o ForwardAgent=no exe.dev ls --json "$vm" | jq -e '.vms == []'
```

Require `true`. Record the verification and final service state in the
ticket. Remove only the two disposable `quince-test.XXXXXXXX` directories
created for this run (`$rig` on workstation and `$arm` on relay-host if created),
including any `direct-test` accounts. Keep relay-host's original development
environment. Unset `QUINCE_TEST_RELAY` before any direct-only run.

## Interpreting a regression

The [25 December 2026 results](docs/integration-results.md#forwarded-udp-pilot)
used the public HyperDHT network and the real router forwards. The setup
is recorded in commit `585d4e9` and tickets `qui-nwbp`, `qui-nu5j`,
`qui-6mu9` and `qui-0tw5`.

| Observation | Interpretation |
| --- | --- |
| Direct 20 MiB, 24 direct sessions | Both receipts arrived. The first separate direct mail attempt timed out on the reply and a fresh pair passed. |
| LAN 20 MiB via relay-host, 53 s out and 264 s back | The return paused at 9 MiB and recovered automatically. Check verified progress before restarting. |
| External 4 MiB via relay-host, 275 s out and 136 s back | Both receipts arrived with 13 relay sessions and zero direct. Each leg crossed the Internet twice. |
| Original 8 MiB external trial | The old shared timeout expired at 3 MiB on the return. The [updated driver](e2e/WAN.md) allows 300 seconds plus 40 seconds per MiB per direction. The rerun used 4 MiB. |

Network conditions affect these timings. If the forced external check
fails, check the current address, LAN lease, grants, pin and all four UDP
rules. If it passes but mail stalls, check public discovery, both mailbox
grants, client settings and the route reports. A relay slot has a 60-second
budget and concurrent pairs can select the same slot. Run trials serially
and allow reconnection. Record confirmed defects in the
[porting log](BUGS-FOUND-DURING-PORTING.log).
