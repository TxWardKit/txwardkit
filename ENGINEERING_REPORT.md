# TxWardKit 0.1.0 engineering report

TxWardKit is the rebranded transaction inspection and policy SDK in this repository. Package and CLI: `txwardkit`. Repository: [TxWardKit/txwardkit](https://github.com/TxWardKit/txwardkit). Maintainer: `dansonofbass`. Tagline: Inspect before you sign.

## Implementation and continuity

The existing implementation, security fixes, 102 tests and Git history are retained. SDK functions, finding IDs, monetary units and report schema version are unchanged. The public error class is now `TxWardKitError`; its codes and behavior are preserved. Imports, CLI help, package metadata, documentation, examples, browser globals and development environment-variable names use the new identity.

Original project and upstream fixture copyright notices remain intact. Historic names and legitimate author metadata remain in Git history; they were not rewritten to simulate a new project or different authorship.

The SDK separates Bitcoin/Ethereum decoding, strict runtime schemas, policies, intent comparison, immutable result integrity, reporting and the Node-only CLI. All monetary arithmetic uses bigint. Known Bitcoin fees use supplied previous outputs and local PSBT metadata checks; final size is distinguished from unsigned size. Ethereum supports structured requests and serialized legacy, EIP-2930 and EIP-1559 envelopes, canonical ERC-20 decoding and trusted ABI decoding. Maximum execution-gas cost is not an actual-fee estimate.

Required unknown findings fail closed by default. Intent verification matches Bitcoin output values/counts and supplied Ethereum fields. Live report identity prevents copied or altered reports from being reused as policy inputs. Reports never certify blockchain state, signature validity or contract behavior. See [the threat model](docs/threat-model.md) and [API documentation](docs/api.md).

## Dependencies and validation

No features or runtime dependencies were added for rebranding. Runtime libraries remain bitcoinjs-lib 7.0.5, viem 2.58.14 and Zod 4.6.7. TypeScript strict settings, coverage gates, synthetic/public fixtures and MIT attribution are unchanged. The build exports ESM, CommonJS, corresponding declarations and a CLI; installed-package consumer tests use the generated tarball rather than source links.

The complete `npm run release:check` passed with exit code 0 for the new identity: npm ci, formatting, lint, strict types, all 102 tests, coverage, SDK/docs builds, package validation, fresh installed-package consumers and advisory auditing. Coverage is 96.96% lines (480/495), 100% functions (83/83), 95.60% branches (631/660) and 97.17% statements (516/531). No coverage or compiler settings were weakened.

Fresh package: `txwardkit-0.1.0.tgz`, 44,564 bytes compressed, 190,271 bytes unpacked, exactly ten intended files. SHA-256: `5f6a4a14ec45e5f6ddb9d8c389e8cbababe58ee17fd9bb35dc333d86dc4bcfe8`. Explicit npm pack dry-run and packing succeeded. ESM/CJS imports, declarations, new error name, the installed `txwardkit` executable, CLI exit codes, examples and real Chromium/Firefox/WebKit operations passed. SDK browser operations made zero network requests; npm audit reported zero vulnerabilities.

All 12 source-module syntax trees match the previous implementation after reversing brand substitutions; formatting changes are ignored. The rebranding source commit is `97937283e46d9b0052e76585d86a9c9463f78ab6`. The prior 13 commits and their authorship remain intact. Publishing-scope Gitleaks scans and historical content privacy checks found no credentials or unintended private paths; original author metadata is retained intentionally.

Documentation is built from local Markdown into `docs/_site`. No framework deployment, hosting account or website repository is needed for validation. The optional playground remains deferred.

## Publication boundary

Both GitHub authentication mechanisms were verified as `dansonofbass`. The existing public destination returned empty-repository responses for commits and refs; Git advertised no refs. The initial push is authorized, but repository creation, force pushes, history rewrites, npm publishing, releases/tags, topics, organization changes and deployments are excluded.

The current registry lookup for `txwardkit` returned HTTP 404 on 2026-12-18. This is a public visibility observation, not a name reservation or registration guarantee. The package has not been published to npm.

CI covers Node 22/24 on Ubuntu, Windows and macOS, with three browser engines. Only the validation workflow runs on pushes; the existing npm release workflow requires a manual dispatch and separate configuration/approval. This document records the pre-push validation snapshot. The resulting remote commit and live Actions status are post-push observations included in the final handoff, without assuming remote success from local results.

Version 0.1.0 remains experimental and unaudited. PSBT v2, signing/broadcasting, custody, blockchain-state verification, simulation, blob/authorization processing, account abstraction, L2 fee accounting and additional chains remain unsupported. No new functionality is represented as implemented.
