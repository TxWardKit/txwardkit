# CLI and JSON

Use `txwardkit inspect bitcoin --hex-file transaction.hex --network mainnet` or replace `--hex-file` with `--psbt-file`. Ethereum accepts `txwardkit inspect ethereum --file transaction.json`. Files contain transaction data directly, not an inspection request envelope. Serialized Ethereum data is a JSON string; structured data is a JSON object.

Example transaction.json:

```json
{
  "chainId": 1,
  "to": "0x1111111111111111111111111111111111111111",
  "value": "1000000",
  "gas": "21000",
  "gasPrice": "10"
}
```

Example policy.json:

```json
{ "schemaVersion": "1", "maxFee": "300000", "allowedChainIds": [1] }
```

Use `--policy policy.json` and `--format json|text|markdown`. The transaction path `-` reads stdin. Files and stdin share a bounded descriptor reader, so file size changes or special files cannot bypass the read limit. JSON integers for monetary fields are rejected even if numerically small; use decimal strings without signs, leading zeroes, exponents, or fractions. JSON containing duplicate keys (including equivalent escaped names) or prototype-related keys is rejected.

Exit 0 means passing or warning-only assessment; warnings are printed. Exit 1 is blocked; 2 is unknown or not assessed; 3 is invalid input or execution error. No policy can yield exit 2 even for a well-formed transaction. `--help` and `--version` exit 0.

Files and stdin are limited to 2 MB encoded text. The SDK defaults to 1 MB decoded transaction data and 10,000 transaction items. `limits.maxBytes` and `limits.maxItems` are SDK options; the CLI keeps its defaults. Filesystem errors do not print raw transaction data. CLI arguments never become shell commands.
