# API reference

Report-only APIs require a full live report; passing a summary to `withIntent` raises `INVALID_INPUT`. Decision/serialization options reject unknown keys and incorrect types. Unsupported text/Markdown format arguments and malformed custom-rule containers also raise typed input errors.

Install the local tarball with `npm install ./txwardkit-0.1.0.tgz`. The package root exports both ESM and CommonJS entries, each with declarations. Import types such as `Report`, `Finding`, `Summary`, `Policy`, `Intent`, `BitcoinRequest`, and `EthereumRequest` from the root.

| Export                                                    | Behavior                                                                      |
| --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `inspectBitcoin(request): Report`                         | Strict validation; raw or PSBT v0 decoding; normalized Bitcoin report         |
| `inspectEthereum(request): Report`                        | Strict validation; structured or serialized Ethereum decoding                 |
| `definePolicy(config): Policy`                            | Validates configuration; no executable expressions                            |
| `evaluatePolicy(report, config, customRules?): Report`    | Replaces configured policy findings, retaining structural findings and intent |
| `compareIntent(reportOrSummary, intent): Finding[]`       | Compares supported transaction fields                                         |
| `withIntent(report, intent): Report`                      | Replaces intent findings and recomputes decision                              |
| `applicationDecision(report, { rejectUnknown? }): string` | `accept`, `reject`, or `not_assessed`; unknowns rejected by default           |
| `serializeReport(report, { redact? }): string`            | Deterministic JSON with decimal bigint values                                 |
| `formatReport(report, format?): string`                   | Text by default; also `markdown`                                              |
| `parseJsonInput(text): unknown`                           | Parses JSON monetary fields as canonical bigint values                        |
| `classifyScript(hex): string`                             | Classifies supported Bitcoin output script patterns                           |
| `policySchema`, `intentSchema`                            | Strict Zod schemas for application configuration boundaries                   |
| `TxWardKitError`                                          | Typed exception with stable `code`                                            |

Malformed requests throw `INVALID_INPUT`. Malformed transaction encodings throw `INVALID_TRANSACTION`. Unsupported serialized Ethereum envelopes or PSBT versions throw `UNSUPPORTED_TYPE`. Metadata contradictions throw `INCONSISTENT_UTXO`; resource limits throw `INPUT_LIMIT`; failing or malformed custom rules throw `CUSTOM_RULE_ERROR`. Missing information is represented in a report rather than hidden by an exception.

Every finding includes a stable rule ID, status, severity, required flag, message, evidence, provenance, and assumptions. Unknown results include suggested remediation. Built-in findings are required except the ERC-20 selector warning.

Reports include schema version `1`, normalized summary, fee kind/unit/provenance, findings, aggregate decision, missing information, assumptions, unsupported features and limitations. Decimal JSON is an output format, not an automatic report round-trip parser. Redaction produces a minimal review record and removes summary, evidence, and provenance; do not treat it as a full report.

Reports and their nested data are frozen snapshots with a private runtime identity. Policy, intent, formatting and decision APIs accept only live results from the same loaded SDK entry. Object spreads, structured clones, prototype imitations, and JSON reconstruction do not retain that identity. Keep application annotations separately. Reinspect original transaction data after transport or between SDK instances; the identity is an in-process integrity boundary, not a cryptographic proof of transaction authorization or blockchain validity.
