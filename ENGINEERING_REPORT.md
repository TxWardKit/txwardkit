# TxGuard 0.1.0 engineering report

Review date: 2026-12-18 (session date). This is an experimental, unaudited local release candidate. No npm publication, remote repository creation, push, public release, account configuration or documentation deployment has occurred.

## Architecture and implemented behavior

Single TypeScript package with three runtime dependencies: bitcoinjs-lib 7.0.5, viem 2.58.14 and Zod 4.6.7 (installed versions). `src/bitcoin.ts` and `src/ethereum.ts` decode and normalize; `schemas.ts` validates runtime inputs; `policies.ts` evaluates deterministic rules; `intent.ts` compares supplied intent; `reporting.ts` aggregates findings and formats reports. `types.ts` defines normalized reports; `errors.ts` supplies stable typed exceptions. The SDK entry has no filesystem imports. Node-specific reading and argument handling live in `cli.ts`.

The small, flat module layout keeps protocol and application logic distinct without empty directories or one-use abstraction layers. Monetary values use bigint, uint256 bounds or Bitcoin supply bounds. Ratio limits use integer cross-multiplication; Bitcoin fee rates are reported as exact numerator/denominator fractions.

Bitcoin supports raw hexadecimal transactions and PSBT v0 hexadecimal/Base64. It reports version, locktime, inputs/sequences, output scripts/addresses/values, duplicate inputs, sequence RBF, known fees, size provenance, and final weight/vsize when available. P2PKH, P2SH, P2WPKH, P2WSH, P2TR, OP_RETURN and unknown patterns are distinguished. Non-witness txid/index checks, caller/PSBT conflicts, supply overflow and negative fees are handled explicitly. Metadata provenance never claims external verification.

Ethereum supports structured requests and serialized legacy, EIP-2930 and EIP-1559 envelopes, including parsing signature fields without verifying signatures. It reports recipient, chain ID, value, nonce, gas and fee fields, maximum execution-gas cost, selector, creation, ERC-20 transfer/approve/transferFrom and optional trusted ABI decoding. Contradictory fee fields and arithmetic overflow are rejected. Mainnet provides L1 fee context; other chain IDs require caller-declared L1 context for total-spend policies, otherwise the result is unknown.

Policies cover native amount, absolute fee, known total native spend, exact fee ratios, allowed/blocked destinations, required information, Bitcoin output expectations/scripts/duplicates/RBF, and Ethereum chain IDs/spenders/unlimited approvals/calldata/creation. Custom rules are trusted synchronous functions with validated findings and cloned summaries. Required unknowns prevent passing decisions and default application acceptance fails closed. Empty/inapplicable policies are not an assessment. Selector warnings remain visible.

Intent checks compare exact Bitcoin output multisets, including values and counts, and explicit authorization of extra outputs. Ethereum checks supplied chain IDs, recipient, native value, calldata, creation, spender and approval amount. `withIntent` recomputes the aggregate decision.

Public API: `inspectBitcoin`, `inspectEthereum`, `definePolicy`, `evaluatePolicy`, `compareIntent`, `withIntent`, `applicationDecision`, `serializeReport`, `formatReport`, `parseJsonInput`, strict policy/intent schemas, typed errors and public report/request types. `classifyScript` exposes pattern classification. README examples exercise the packed package.

CLI: help/version; Bitcoin `--hex-file`/`--psbt-file` plus explicit network; Ethereum `--file`; optional `--policy`; JSON/text/Markdown; bounded stdin via `-`. Exit codes: 0 passing/warning, 1 blocked, 2 unknown/not assessed, 3 invalid input. Monetary JSON uses canonical decimal strings. No command arguments are executed as shell code.

## Research and dependency choices

See [market research](docs/market-research.md) for dated registry observations and source URLs. Studied bitcoinjs-lib, scure-btc-signer, noble-curves and viem source/configuration/tests where available. Also compared ethers, Adamik, Caravan, ceg-intent, txfence and MetaMask transaction infrastructure. Intent verification and policies already exist elsewhere; no first-or-only claim is made.

bitcoinjs-lib handles protocol parsing and PSBT metadata; viem supplies Ethereum envelope and ABI utilities; Zod supplies strict schemas. No cryptographic primitive was implemented. Installed development versions: TypeScript 6.0.3, tsup 9.0.0, Vitest/coverage 5.1.2, fast-check 5.0.1, ESLint 10.17.0, typescript-eslint 8.76.0, Prettier 3.10.3, esbuild 0.28.2, Playwright 1.66.0, marked 18.4.2, publint 0.3.25 and Are The Types Wrong 0.18.6. Exact transitive resolution is in package-lock.json.

VitePress was evaluated but removed after npm audit reported vulnerable transitive Vite/esbuild versions (including a critical Vite finding). The replacement is a small static Markdown builder using marked; it emits ten locally authored documentation pages, original SVG branding and no application server. The runtime dependency set is unchanged.

Public npm lookups of `txguard` and `@dansonofbass/txguard` returned registry HTTP 404, while dependency lookups succeeded. Public GitHub `dansonofbass/txguard` lookup returned HTTP 404. These observations do not guarantee name registration rights or reveal private repositories. A separate cache EPERM failure was resolved using a workspace-local npm cache and was not mistaken for name availability.

## Measured validation

Environment: Windows, Node.js 24.18.0, npm 11.16.0, Git 2.55.0.windows.2. The preinstalled Node 24 LTS was retained. PowerShell's blocked npm.ps1 shim was bypassed using npm.cmd; execution policy was not changed.

Current test result: 82 tests pass across four Vitest files. Two deterministic property tests exercise 100 ratio cases (seed 140174) and 50 Bitcoin monetary cases (seed 174370). These runs are not counted as separate tests. Synthetic fixtures are original MIT-licensed data. No RPC, funds, private keys or wallet records are required.

Final coverage: lines 98.41% (372/378), functions 100% (70/70), branches 96.33% (552/573), statements 98.52% (401/407). SDK code is measured; the standalone CLI is exercised as an installed package rather than included in source instrumentation. Schema and error modules are included in the JSON coverage report even when the console table elides fully covered files.

All mandatory checks completed successfully in the final post-review aggregate run:

| Command                           | Exit code / result                                   |
| --------------------------------- | ---------------------------------------------------- |
| `npm ci`                          | 0; installed from the lockfile                       |
| `npm run format:check`            | 0                                                    |
| `npm run lint`                    | 0                                                    |
| `npm run typecheck`               | 0; strict options retained                           |
| `npm run test`                    | 0; 82 tests, four files                              |
| `npm run test:coverage`           | 0; all coverage gates passed                         |
| `npm run build`                   | 0; ESM, CJS, both declarations and CLI               |
| `npm run build:docs`              | 0; ten static pages                                  |
| `npm run check:package`           | 0; publint and Are The Types Wrong                   |
| `npm run test:consumer`           | 0; installed tarball, types, CLI, examples, Chromium |
| `npm run release:check`           | 0; complete ordered aggregate including audit        |
| `npm audit --audit-level=low`     | 0; zero vulnerabilities                              |
| `npm pack --dry-run` / `npm pack` | 0; intended allowlist inspected                      |

publint's sole informational suggestion was to declare sideEffects for bundler optimization; no such promise is required for correctness and none was added. Are The Types Wrong reported no problems. No mandatory validation gate remains unresolved locally.

An earlier aggregate run stopped with a nonzero exit at formatting because a final tsconfig edit was still in progress. No checks were bypassed; formatting was corrected and the complete suite subsequently passed. Earlier test-fixture problems were fixed without reducing compiler strictness or coverage thresholds.

Final packed consumer verification passed JavaScript ESM import, CommonJS require, NodeNext ESM/CommonJS declaration compilation without skipLibCheck, CLI exit codes 0–3, both README JavaScript examples, standalone TypeScript example compilation/execution, warnings, invalid policies, oversized CLI files, Bitcoin network requirements, Markdown output and browser bundling/execution. TypeScript consumer checks use actual package exports rather than workspace paths.

Actual browser execution: headless Chromium 160.0.8195.19, Ethereum fee/policy inspection and Bitcoin unknown-fee inspection, zero network requests during SDK operations. Browser bundling succeeded with esbuild platform `browser`. Firefox, WebKit and a manual graphical browser review were not run.

Final verified tarball: `txguard-0.1.0.tgz`, 39,115 bytes compressed / 165,256 bytes unpacked, ten intended files. Package contents are README, SECURITY, CHANGELOG, LICENSE, package.json, ESM/CJS SDK, their declarations and CLI. Dependencies resolve from a fresh temporary installation outside the repository. No workspace link is used.

Node 24.18.0 on Windows is locally verified. Node 22 and Linux/macOS have not been executed locally; CI is prepared for Node 22/24 on Ubuntu and Windows. No remote Actions result is claimed. The SDK engine floor is Node 22.14/24; development uses tsup 9, requiring Node 22.18+ or 24.11+. Browser checks are actual Chromium execution, not solely bundler success.

## Maintainer review and security findings

Reviewed all authored source, tests, configuration, scripts, workflows, documentation and examples. Resulting changes:

- Replaced vulnerable documentation tooling and removed its dependency tree.
- Prevented unknown chain context from silently passing total-spend checks.
- Added strict normalized-summary and report-consistency validation.
- Reported Bitcoin fee rates as exact fractions and kept unsigned estimates separate.
- Removed unused imports and an unnecessary CLI read wrapper.
- Avoided shell execution in package consumer/release orchestration.
- Moved build cleanup before parallel entry builds to avoid output deletion races.
- Added LF checkout rules for Windows formatting consistency.
- Moved the standalone example to package-root imports and packed compilation/execution.
- Retained genuine warnings, required unknowns and explicit unsupported features.

Source/repository scans found no TODO implementations, raw private keys, access tokens, private fixtures or debug statements in SDK source. Console output occurs only in the CLI, documentation examples and developer validation scripts. Strict TypeScript remains enabled, including unchecked indexes and exact optional properties. No lint suppressions, arbitrary expression evaluation, private-key operations or network clients were added.

The latest completed npm audit found zero vulnerabilities across 265 packages. This is a registry advisory result, not an audit of TxGuard. Input limits, metadata assumptions, trusted custom rules and ABI limitations are documented in the threat model. CLI oversized input, malformed encodings, strict configuration keys, ratio precision, unknown aggregation and inconsistent metadata have regression coverage.

Malformed report values are rejected by schemas; custom rule evidence is application-controlled. Hostile getters/proxies and custom code are not a sandbox boundary. Selector recognition never establishes contract behavior. Applications must authenticate their supplied metadata and configure meaningful policies.

## Unsupported, deferred and external work

Unsupported: PSBT v2, signing/broadcasting, custody/seed handling, blockchain-state validation, smart-contract simulation, blob fee accounting, EIP-7702 authorization processing, ERC-4337/account abstraction, L2 fee accounting, arbitrary contract analysis, additional chains. Unsupported envelopes are explicitly rejected. Unknown metadata and missing size/fees are reported.

Deferred: interactive playground, additional browsers, independent audit, expanded protocol vectors and external review. These are not represented as implemented features. The lightweight static documentation site is implemented; no deployment has occurred.

External setup remains owner-controlled: GitHub repository creation/push, real CI execution, private vulnerability reporting, protected npm-release environment, first npm publication and trusted publisher relationship. Workflow-dispatch publishing uses immutable verified Actions commits and OIDC permissions; no push/PR publishes. npm trusted publishing requirements were checked against the official docs: Node 22.14+, npm 11.5.1+, matching package/repository/workflow/environment settings. An unpublished package is not assumed to have this setup.

Publication and deployment instructions are in [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md), including a separate initial publication path. Suggested repository description: “Offline transaction inspection and configurable policy enforcement for Bitcoin and Ethereum.” Release notes are in CHANGELOG.md. Future work should prioritize independent review, broader public protocol vectors, more browser/runtime verification and clearer integration patterns before expanding protocol scope.

## Local history and final gate

Focused local commits:

- `ff06166` — initialize package and strict tooling.
- `06e8c56` — inspection, policies and intent.
- `c6706ba` — regression/property tests and packed consumers.
- `958de32` — documentation and owner-controlled release workflows.
- `398006b` — expanded packed CLI checks, standalone TypeScript example and LF checkout rules.

Final validation and report commits will follow these commits; use `git log --oneline` for their hashes rather than embedding a self-referential report commit hash. No historical authorship, dates or contributors were invented. Git uses the preconfigured user identity.

Final aggregate gate: passed, exit code 0. All local mandatory gates passed after maintainer review. Handoff status: clean tracked working tree, checked after the final report commit, with ignored build output, tarball, coverage, npm/browser caches and source-study notes retained locally. No generated artifacts or caches are tracked. Only documentation clarifications and recording measured results followed the successful aggregate run; formatting and the ten-page documentation build both passed again after these edits.

Git metadata was initially owned by the sandbox account. Ownership of the newly created `.git` directory was assigned to the existing Windows user so ordinary Git works without a global safe-directory exception. No global Git identity or settings were changed. Local commits and verification do not constitute independent review or production certification.
