# Bitcoin inspection

Requests contain `format: 'raw' | 'psbt'`, `data`, and explicit `network: 'mainnet' | 'testnet' | 'regtest'`. A transaction does not encode its network. PSBT input accepts canonical Base64 or hexadecimal. Version 2 is rejected before the v0 parser.

Raw transaction lengths must use minimal encoding. PSBT framing, key types, witness UTXO script lengths and finalized witness vectors are checked for canonical lengths, truncation and trailing data before they can contribute to a report. Decoded negative monetary values are rejected even when other UTXO information is missing.

Optional `prevouts` entries have `txid`, `index`, `valueSats`, and optional hexadecimal `script`. Values are bigint satoshis, bounded by Bitcoin's maximum supply. Duplicate metadata, unused references, conflicting values/scripts, non-witness transaction ID mismatches, missing referenced indexes, and negative derived fees are rejected.

Input provenance distinguishes caller values, witness UTXO metadata, non-witness metadata checked locally, and missing values. No provenance denotes external verification. A witness UTXO value cannot by itself prove the previous transaction's value. When final size and fee are available, `summary.feeRate` contains the exact fraction `{ numeratorSats, denominatorVbytes }`; it is never rounded to a floating-point number.

Summary fields include transaction version, locktime, previous-output references, sequence values, output scripts/addresses and exact values, duplicate detection and sequence-based RBF signaling. Scripts recognized: P2PKH, P2SH, P2WPKH, P2WSH, P2TR and OP_RETURN. Unknown scripts retain their hex. Taproot output address encoding does not require signature verification.

Fees are input sum minus output sum, available only when all input values are supplied. Finalized PSBTs provide weight and virtual size via extraction without fee-policy rejection; this does not verify signatures. Raw transactions with unlocking data are treated as final for size accounting only. Empty unlocking data remains an unsigned-size estimate. No fee-rate check uses an unsigned estimate. Exact fee-rate policy comparison is `fee <= limit × virtualSize`, with no rounded division.

Bitcoin total native spend is the sum of all outputs and fees, including possible change; it is deliberately conservative. Supply the intended external recipient amount separately for ratios. Outputs are never inferred to be change. RBF indicates sequence values below `0xfffffffe`; current node mempool policy and inherited signaling are outside scope.

References: [BIP174](https://bips.dev/174/), [BIP370](https://bips.dev/370/), [BIP125](https://bips.dev/125/), [BIP141](https://bips.dev/141/).
