# Security policy

Version 0.1.0 is experimental and has not received an independent security audit. Only the current 0.1.x line is intended to receive fixes; no remote support history is claimed.

Do not post exploitable vulnerabilities, private transaction data, keys or seed phrases in public issues. Before publishing this repository, the owner must enable GitHub private vulnerability reporting. Once enabled, use the repository Security tab's private reporting action. If unavailable, contact the owner through an existing private GitHub channel and request a disclosure route before sending details. No email address or response SLA is asserted here.

Include affected version, minimal synthetic reproduction, expected behavior and impact. Coordinate public disclosure with the maintainer. Ordinary non-sensitive bugs can use public issues after publication.

TxWardKit performs static inspection and configured checks. It does not verify blockchain state, unspentness, signatures, execution behavior or total L2 costs. Applications must authenticate metadata, establish intent, enforce fail-closed decisions, and protect report output. See [the threat model](docs/threat-model.md).
