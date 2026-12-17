# TxWardKit documentation

TxWardKit is a local inspection and policy layer. A wallet or backend supplies a transaction, policy, and optional intent; TxWardKit returns normalized values and findings. The caller decides whether to proceed.

- [API and installation](api.md)
- [Bitcoin inspection](bitcoin.md)
- [Ethereum inspection](ethereum.md)
- [Policies and custom rules](policies.md)
- [Intent comparison](intent.md)
- [CLI and JSON input](cli.md)
- [Security model and limitations](threat-model.md)
- [Research and engineering references](market-research.md)
- [Contributing and release process](contributing.md)

Use the local tarball until the owner publishes the package. Monetary API values are bigint, JSON values are decimal strings, and equivalent inspections are deterministic. Reports have no timestamps or random IDs.
