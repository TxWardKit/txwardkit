# Changelog

## 0.1.0 — unreleased

### Changed

- Rebrand the package, CLI and public error type as TxWardKit (`txwardkit`, `TxWardKitError`).
- Move repository metadata and documentation links to TxWardKit/txwardkit; retain original history and license notices.

### Added

- Bitcoin raw and PSBT v0 inspection with exact fees and local UTXO consistency checks.
- Ethereum structured and serialized legacy, EIP-2930 and EIP-1559 inspection.
- ERC-20 transfer, transferFrom and approval decoding.
- Deterministic policies, explicit unknowns and transaction intent comparison.
- JSON/text/Markdown reporting, CLI, ESM/CommonJS exports and declarations.
- Synthetic regression/property tests, packed consumer checks and static documentation.

This experimental release candidate is unaudited. Publication remains owner-controlled.

### Fixed

- Validate report-only intent calls, decision/reporting options and custom-rule containers with typed errors.

- Reject altered or reconstructed inspection results at policy and decision boundaries.
- Reject negative Bitcoin values, noncanonical lengths, trailing PSBT records and malformed final witnesses.
- Keep noncanonical ERC-20 address padding unrecognized.
- Validate recipient policy addresses and reject duplicate JSON configuration keys.
- Bound CLI reads through file descriptors and compare output intents in linear time.
- Publish static documentation output to `docs/_site` and validate all three browser engines.
