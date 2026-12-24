#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
if (( $# > 2 )); then
  echo "usage: $0 [PATH_TO_NAT_PEER [PATH_TO_QUINCE]]" >&2
  exit 2
fi
for command in unshare nsenter ip nft python3 timeout; do
  if ! command -v "$command" >/dev/null; then
    echo "The isolated Linux NAT lab requires $command." >&2
    exit 77
  fi
done
# No privileged fallback. All topology creation runs in a fresh network
# namespace. PID 1 exiting also tears down any remaining namespace keepers.
isolate=(unshare --user --map-root-user --net --pid --fork --mount-proc --kill-child)
if ! "${isolate[@]}" true; then
  echo 'The NAT lab requires unprivileged user, network, PID and mount namespaces.' >&2
  exit 77
fi
if (( $# == 0 )); then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  adapter="$tmp/peer"
  (cd "$root" && blood build nat_peer.main -o "$adapter")
else
  adapter=$(realpath "$1")
fi
test -x "$adapter"
extra=()
if (( $# == 2 )); then
  test -x "$2"
  extra+=("$(realpath "$2")")
fi
timeout --kill-after=2s 255s "${isolate[@]}" python3 -I -B \
  "$root/interop/nat/verify.py" "$adapter" "$(readlink /proc/self/ns/net)" "${extra[@]}"
