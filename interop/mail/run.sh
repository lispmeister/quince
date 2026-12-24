#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
work=$(mktemp -d "${TMPDIR:-/tmp}/quince-mail.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
blood build mail_codec.main -o "$work/mail"
node interop/mail/codec/verify.mjs "$work/mail"
blood build store_adapter.main -o "$work/store"
node interop/store/verify.mjs "$work/store"
node interop/store/transfers.mjs "$work/store"
blood build delivery_probe.main -o "$work/delivery"
node interop/delivery/verify.mjs "$work/delivery"
