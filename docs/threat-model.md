# Threat model and limitations

TxWardKit operates before signing or broadcasting, with no network dependency, telemetry or secret material. The protected boundary is an application-defined static transaction policy, not consensus validity or contract execution.

Live SDK reports are immutable and carry a private construction identity. All APIs consuming reports or summaries reject plain copies and reconstructed objects. This prevents fee, calldata, structural findings, or unit fields from being altered between inspection and evaluation. JSON output is a review record and cannot be promoted back into a live report. Reinspect source transaction data after transport; always bind the inspected payload to the payload actually signed. This boundary does not isolate malicious code already executing inside the application.

| Threat                              | Handling and residual limitation                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Malformed encodings                 | Established parsers plus strict request schemas; typed errors replace dependency exceptions                                                       |
| Oversized input/resource exhaustion | Default 1 MB decoded bytes, 10,000 input/output or access-list items; configurable upper bounds 10 MB/100,000; JSON and CLI bounded to 2 MB       |
| Monetary precision                  | bigint only; uint256 and Bitcoin supply bounds; safe integer metadata; exact ratio products                                                       |
| Prototype pollution                 | Strict schemas and rejection of prototype-related JSON keys; no executable expressions                                                            |
| Malicious policy configuration      | Unknown keys rejected; custom rules are trusted synchronous application code and are not sandboxed                                                |
| Duplicate Bitcoin inputs            | Always blocked, independent of optional policy configuration                                                                                      |
| Forged UTXO metadata                | Non-witness txid/index checks and cross-source consistency; witness and caller values still need external authentication                          |
| Untrusted ABI                       | Caller must supply a trusted ABI; decode failures remain unknown; ABI complexity capped to 1,000 top-level entries                                |
| Unsupported transaction types       | Rejected explicitly; no partial blob or authorization accounting                                                                                  |
| Sensitive logging                   | No full raw transactions in reports; optional redaction removes transaction summary and evidence; applications must protect stdout/reports        |
| Dependency supply chain             | Lockfile, audits, packed consumer tests and minimal runtime dependencies; not a substitute for independent auditing                               |
| False positives                     | Conservative totals include Bitcoin change; unsigned fee rates remain unknown                                                                     |
| False negatives                     | Selector recognition cannot prove behavior; metadata cannot prove chain state; applications must configure meaningful policies and compare intent |

Size limits reduce exposure but are not a formal CPU or memory budget. Schemas must still inspect already-allocated JavaScript objects. Hostile in-process objects with getters/proxies and trusted custom code are outside the isolation boundary. Use a worker/process boundary and upstream request limits for untrusted services.

Reports do not verify signatures, input spendability, current balances, recipient ownership, intrinsic gas, or consensus acceptance. Empty unlocking data is treated conservatively; presence of unlocking bytes only establishes serialized size. Bitcoin RBF is sequence signaling, not a promise of replacement. Ethereum total-spend accounting assumes L1 execution fees and excludes tokens; L2 use is unsupported even if a chain ID can be parsed.

Version 0.1.0 is experimental and unaudited. A passing result means the supplied checks passed against supplied information. Required unknowns fail closed through `applicationDecision` unless the application explicitly opts out. There is no universally safe verdict.
