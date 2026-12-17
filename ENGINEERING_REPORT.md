# TxGuard 0.1.0 engineering report

Reviewed on 2026-12-18. This report supersedes the earlier implementation handoff. Results below come from source inspection and executed checks, not the earlier coverage claims. TxGuard remains experimental and has not received an independent security audit.

## Architecture and supported behavior

One TypeScript package. `bitcoin.ts` and `ethereum.ts` decode and normalize using bitcoinjs-lib and viem; `schemas.ts` validates runtime inputs; `policies.ts` evaluates rules; `intent.ts` compares supplied intent; `reporting.ts` aggregates and formats results. `bitcoin-address.ts` validates network-specific address comparisons. `result.ts` creates immutable live results with private construction identity. `cli.ts` contains the Node filesystem boundary; the SDK entry has no filesystem imports.

Bitcoin formats: raw hex and PSBT v0 hex/Base64. Reports cover input references, sequences, version/locktime, network-aware output scripts/addresses, duplicate inputs, RBF signaling, exact known fees, and final versus unsigned size. Fee rates are exact satoshi/vbyte fractions. Previous-transaction IDs/indexes and cross-source metadata consistency are checked locally. Values remain caller/PSBT metadata, never proof of blockchain state or unspentness.

Ethereum formats: structured requests and serialized legacy, EIP-2930 and EIP-1559 envelopes. Native monetary values and execution-gas limits use bigint. Gas cost is a maximum execution-gas bound. ERC-20 transfer, approve and transferFrom require canonical ABI encoding; a trusted caller ABI can decode additional canonical calls. No selector establishes contract behavior or token identity. Total native spending outside mainnet requires explicit caller-declared L1 fee context; unsupported L2 costs remain outside scope.

Policies cover fees, intended native amounts, known total native spend, exact basis-point ratios, recipients, required information, Bitcoin outputs/scripts/RBF, Ethereum chain IDs/spenders/approvals/calldata/creation, and trusted synchronous custom rules. Required unknowns prevent a passed decision and are rejected by default. Empty/inapplicable policy sets are not an assessment. Intent checks compare exact Bitcoin output multisets and supported Ethereum fields. Outputs are never inferred to be change.

API: inspection functions, `definePolicy`, `evaluatePolicy`, `compareIntent`, `withIntent`, `applicationDecision`, JSON/text/Markdown reporting, strict schemas, typed errors and exported request/report types. Live reports and summaries are frozen SDK results; copies, prototype imitations, reconstructed JSON, and results from another loaded SDK entry are rejected at consuming boundaries. Transport original transaction data and reinspect it. The in-process identity does not authenticate a signing payload or blockchain state.

CLI: Bitcoin raw/PSBT files with explicit network, Ethereum JSON/serialized input, policy files, bounded stdin, text/JSON/Markdown, help and version. Files and stdin share a bounded descriptor reader. Exit codes are 0 passing/warning, 1 blocked, 2 unknown/not assessed, 3 invalid input/execution error. JSON monetary fields are canonical decimal strings; duplicate and prototype-related keys are rejected.

## Research, dependencies and supply chain

[Market research](docs/market-research.md) records source study and overlap with bitcoinjs-lib, scure-btc-signer, noble-curves, viem, ethers, Adamik, Caravan and existing policy/intent products. No first-or-only claim is made. No implementation code was copied. Public Bitcoin size fixtures retain the upstream MIT notice, and the signed EIP-155 example is attributed without signing material.

Runtime versions remain bitcoinjs-lib 7.0.5, viem 2.58.14 and Zod 4.6.7; current registry latest metadata matched these versions during review. All three are MIT licensed. A fresh consumer's transitive runtime inventory produced 43 dependency entries including repeated graph occurrences; all declared MIT. Runtime dependencies remain external to the SDK bundle and carry their own notices. The lockfile fixes exact development resolution.

Build/test versions include TypeScript 6.0.3, tsup 9.0.0, Vitest/coverage 5.1.2, fast-check 5.0.1, ESLint 10.17.0, Prettier 3.10.3, esbuild 0.28.2, Playwright 1.66.0, marked 18.4.2, publint 0.3.25 and Are The Types Wrong 0.18.6. Development requires Node 22.18+ or 24.11+; the SDK declares Node 22.14+ and 24.

`npm audit` reported zero advisories. `npm audit signatures` exited 0: 264 installed packages had verified registry signatures and 103 had verified attestations. This does not certify TxGuard or guarantee dependency safety. Public registry HTTP 404 was reproduced for both proposed package names, and the intended public GitHub repository returned HTTP 404. Neither response reserves a name or reveals private repositories.

## Maintainer review

The same review brief was repeated after `8b97854`. That pass found a remaining error-contract gap: `withIntent` accepted the identity of a live summary before trying to use report-only fields, producing a raw TypeError. It now validates the full report first. Decision/serialization options, format arguments and custom-rule containers also have explicit runtime validation, with three additional regression tests. These changes are committed as `c19f1a4`; no new transaction-policy bypass was reproduced in this repeat pass. The complete release aggregate and fresh Node 22/24, Linux and three-browser consumer checks were repeated successfully after these changes; the artifact below supersedes the previous review's tarball.

The review reproduced and fixed report tampering, permissive Bitcoin/PSBT framing, negative decoded Bitcoin values, malformed finalized witnesses, noncanonical ERC-20 padding, invalid recipient policy addresses, duplicate JSON keys, unbounded special-file reads, and quadratic output matching. See [FINAL_REVIEW.md](FINAL_REVIEW.md) for impact, fixes and regression evidence.

The documentation builder itself still used a framework-specific hidden output directory despite being a custom Markdown builder. It now writes to `docs/_site`, and all deployment instructions and ignores match. External Markdown URLs are preserved rather than rewritten to nonexistent HTML URLs. The built site has ten pages; 109 local links and preservation of external Markdown URLs were checked.

Every tracked source file, new helper, test, example, configuration, workflow and documentation page was inspected. No compiler or coverage gate was weakened. Original commit history and fixture attribution were retained. No SDK debug logging, unfinished implementation, private signing material or credentials was found. CLI and developer-script output is intentional. Generated caches, portable runtimes, tarballs, coverage and source-study material remain ignored.

## Measured tests and runtime verification

102 Vitest tests pass across five files: 82 existing tests plus 20 review cases. Property tests use seeds 140174 (100 ratio cases) and 174370 (50 Bitcoin amount cases); iterations are not counted as separate tests. Public Bitcoin vectors check non-witness and witness weight/vsize; EIP-155 checks signed-envelope parsing and exact gas cost. Private keys are neither stored nor used.

Measured SDK coverage: 96.96% lines (480/495), 100% functions (83/83), 95.60% branches (631/660), 97.17% statements (516/531). CLI behavior is exercised through installed artifacts rather than included in SDK source instrumentation.

Executed environments: Windows Node 24.18.0 and portable Node 22.24.0; native Linux Node 22.24.0 inside the existing Ubuntu WSL distribution. Portable Node binaries were SHA-256 checked against official HTTPS checksum manifests, without changing system installations. Windows packed consumers compiled ESM/CommonJS declarations without skipLibCheck, executed both README examples and the standalone TypeScript example, tested CLI exit codes and malformed/oversized inputs, and ran Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2 with zero SDK network requests. Native Linux consumers exercised ESM/CJS, result integrity, CLI codes 0–3 and bounded `/dev/zero` reading.

No macOS process, native Linux Node 24 release suite, or Linux browser run is claimed. GitHub Actions covers Node 22/24 on Ubuntu, Windows and macOS, with three browsers. Remote CI has not run. Linux smoke checks are not represented as the full remote matrix.

## Release validation and artifacts

The final complete post-review `npm run release:check` passed with exit code 0. Its clean `npm ci`, formatting, lint, strict type checking, tests, coverage, SDK build, documentation build, package validators, fresh tarball consumers and advisory audit all exited 0. Separate final `npm pack --dry-run` and `npm pack` both exited 0. The installed consumer ran every browser engine; the aggregate explicitly overrides diagnostic browser subsets.

Final artifact: `txguard-0.1.0.tgz`, 44,409 bytes compressed and 189,207 bytes unpacked, with exactly ten intended files. SHA-256: `5c49c6ce01a078a3209b5a166014ad2fc626abff8b5a05b7785d2672b6c14909`. Explicit repacking reproduced the consumer artifact. No remote package or documentation deployment was performed.

The final checksum-identical artifact passed repeated native Linux checks and the complete Node 22 Windows consumer suite, including all three browsers. The checksum was recalculated after the final consumer repack and remained unchanged. The working tree is clean at handoff after the report-only commit; generated artifacts and caches remain ignored. The final verdict is READY FOR OWNER-CONTROLLED PUBLICATION, with external CI/setup and independent auditing explicitly unclaimed.

publint emitted only an informational suggestion about sideEffects metadata; Are The Types Wrong found no problems. npm emitted an allow-scripts inventory warning for esbuild; actual SDK and browser builds succeeded, and no install-script allowlist was changed. No vulnerability, compiler, lint, test, coverage or package check was suppressed.

Build artifacts are ESM/CJS SDKs, matching declarations and CLI. The package allowlist is checked against exactly ten intended paths, not a broad filename pattern. Fresh consumer projects install the generated tarball outside the repository; no workspace links are used. The static documentation site is `docs/_site`, built by `npm run build:docs`; no framework CLI or development server is required.

## Release controls, limitations and next steps

CI has read-only contents access and no publishing job. The release workflow is manual, restricted to main, uses a named npm-release environment, and grants OIDC token permission only to publishing. Action commit references were rechecked against GitHub and returned HTTP 200 with matching SHAs. The owner must configure required environment reviewers and npm's matching publisher relationship before use. Ordinary pushes and pull requests never publish. Initial account-authenticated publication and later OIDC publication remain separate, documented steps.

Unsupported: PSBT v2, signing/broadcasting, custody, blockchain-state verification, signature verification, simulation, blobs, EIP-7702 authorizations, account abstraction, L2 fee accounting and additional chains. Intrinsic gas, balances, base-fee viability and consensus acceptance are not assessed. Required unknowns fail closed unless the caller explicitly opts out. Custom rules and caller ABIs are trusted application inputs. A passing configured policy never establishes universal transaction safety.

Deferred: independent security audit, playground, broader protocol vectors and full external runtime matrix. Recommended next work is independent review and real CI evidence before protocol expansion. Publication, repository creation/push, public releases, documentation deployment and account settings remain owner-controlled; none was performed during this review.

[RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) contains exact operator commands and deployment instructions. [FINAL_REVIEW.md](FINAL_REVIEW.md) contains the final verdict, measured handoff and local commit references. Original implementation commits remain intact; review commits are `9aefc7b`, `e50f9eb`, `8a94e0f` and `0c90db0`. The final report-only commit is discoverable with `git log -1`; its own hash is not embedded recursively.
