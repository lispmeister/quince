# Lexicographically ordered integers

The Quince interoperability runner exercises [v2.19.0 lexint.js](https://github.com/holepunchto/compact-encoding/blob/3e126b262d07aee3c887668e175291d8ca1b50cb/lexint.js) against the Blood library. Run `interop/compact-encoding/runner/run.sh` from the Quince root. The adapter passes the 16 lowercase hex digits of a big-endian IEEE 754 binary64 value over the command line. The codec writes its own variable-length wire bytes.

The Blood input domain is finite, nonnegative, integer-valued `f64`. Negative, fractional and nonfinite inputs fail before writing. This avoids JavaScript's incidental byte coercions. Decoding returns `.None` on truncation or a nonfinite result.

Two upstream behaviors affect compatibility.

- **Large values can lose precision.** The large-number representation uses a nested exponent and a six-byte payload. For example, 9007199254740991 and 9007199254740992 both produce `ff140fffffffffff` and decode to 9007199254740731. Compare decoded binary64 bits with the reference decoder, even when they differ from the input.
- **The range 4294967296 through 4294967546 fails standalone decoding.** The encoder computes the exponent after subtracting 251. In this range the exponent is −1 and becomes `ff`, a second large-number marker. Both encoders preserve these bytes. Both decoders fail on the isolated value. Avoid emitting this range in a stream because a decoder can consume bytes from the next value.

Native tests cover all six upstream groups, including the two separate range precision checks. The million-value ordering test uses the eight default seeds to bound VM memory. Run without overriding the seeds for the full sweep.
