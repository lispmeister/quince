#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/quince-utilities.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
blood build wire_utilities.main -o "$work/utilities"
node interop/utilities/verify.mjs "$work/utilities"
