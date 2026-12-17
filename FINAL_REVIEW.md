# TxGuard 0.1.0 final maintainer review

Review date: 2026-12-18. This is a repeat source and release review with reproduced results, not an independent security audit or certification. No external publication, repository creation, push, deployment, release or account-setting change was performed.

Final verdict: **READY FOR OWNER-CONTROLLED PUBLICATION**.

The repeat post-change aggregate and final artifact checks passed. This verdict applies to the fixes in `c19f1a4` and the checksum below, superseding the previous artifact recorded at `8b97854`.

All mandatory local gates and final artifact checks passed. This verdict does not imply an independent audit, security certification, completed remote CI or configured publishing accounts. The owner must complete the external steps below before publishing.

## Scope and findings

The identical brief was submitted again after revision `8b97854`. The repeat pass retained the prior security fixes and reproduced one additional API-contract defect: a branded summary passed to report-only `withIntent` escaped as a raw TypeError. Report-only shape validation now runs first. Decision/serialization options, output format arguments and custom-rule containers also receive explicit runtime validation. Three additional regression tests cover these boundaries. This is an error-contract correction, not evidence of another transaction-policy bypass.

Inspected every tracked source file, all existing tests and new regressions, public examples, README, documentation, package metadata/lockfile, configuration, contribution/security documents, changelog and workflows. Reviewed trust boundaries, exact arithmetic, input limits, supported envelopes, report consumers, unknown propagation, intent multiplicity, and release controls. Existing tests and coverage were rerun; their previous claims were not treated as evidence.

| Finding                         | Reproduced behavior before the fix                                                                                                                   | Change and regression evidence                                                                                                                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| High: report integrity          | Lowering a copied normalized fee produced a passed reevaluation; changing findings produced application acceptance                                   | Live results have private construction identity and are deeply frozen. All consuming APIs reject copies, reconstructed JSON, prototype imitations and direct constructor attempts. Nested custom evidence is copied before freezing. |
| Medium: Bitcoin encoding        | A nonminimal raw input count was normalized; trailing PSBT maps/records could be ignored                                                             | Canonical raw round-trip check; complete PSBT map/key framing, real terminators, expected map counts and canonical embedded unsigned transactions. A zero-valued last byte is not accepted as a terminator.                          |
| Medium: decoded Bitcoin bounds  | Upstream signed decoding can yield negative bigint values; incomplete UTXO data delayed fee validation                                               | Referenced input values and outputs are explicitly checked against both supply bounds before creating any report. Negative values are rejected even with missing other UTXOs.                                                        |
| Medium: finalized PSBT witness  | Dependency extraction can ignore trailing witness bytes or normalize nonminimal vector lengths                                                       | Bounded canonical witness framing, exact consumption, truncation checks and canonical witness-UTXO script lengths before final-size accounting.                                                                                      |
| Medium: ABI interpretation      | Nonzero high address padding decoded as a recognized approval of an allowed spender                                                                  | ERC-20 and trusted-ABI calls must round-trip through canonical ABI encoding. Malformed padding remains unrecognized; relevant restrictions block or return unknown.                                                                  |
| Medium: recipient configuration | Invalid blocked-recipient text could silently have no effect; case-sensitive Bitcoin witness-address comparison could miss an equivalent destination | Chain/network validation and canonical Bitcoin script comparison; Ethereum address validation and case normalization.                                                                                                                |
| Low: ambiguous JSON             | Duplicate or escaped-equivalent policy keys were overwritten before reviver validation                                                               | Bounded token scan rejects duplicate decoded object keys, then ordinary JSON parsing and monetary/schema validation proceed.                                                                                                         |
| Medium: CLI resource boundary   | File size was checked before an unbounded read; changed files or special devices could bypass that check                                             | Files and stdin use the same bounded descriptor reader. Native Linux `/dev/zero` exits 3 after the byte cap instead of reading indefinitely.                                                                                         |
| Low: complexity                 | Bitcoin multiset matching and recipient lists used repeated linear searches                                                                          | Map/set matching preserves output counts and values in linear time; a 1,001-output regression checks matching and mismatch evidence.                                                                                                 |
| Low: documentation deployment   | The custom builder still emitted to a framework-specific hidden directory; external Markdown links were rewritten to invalid HTML URLs               | Builder, ignores and deployment instructions now use `docs/_site`. External Markdown URLs are preserved; ten pages and 109 local links were verified.                                                                                |

No signing, broadcasting, simulation, RPC integration or unrelated features were added. The private result holder is a narrowly scoped class needed for JavaScript private identity, not a global mutable registry. Policy evaluation remains deterministic and read-only. Reports are not portable authorization tokens: callers must reinspect transported transaction data and ensure the signed payload matches the inspected one.

## Tests and measured coverage

102 tests pass in five Vitest files, including 20 new review cases. Existing tests were retained without weaker assertions or compiler/coverage changes. Public non-witness and P2WSH Bitcoin vectors preserve upstream expected size/weight and the upstream MIT notice. The EIP-155 signed example verifies recipient, nonce, native value and exact maximum execution-gas cost; no signing material is included. Fixture provenance is in `tests/fixtures/README.md`.

Coverage: lines 96.96% (480/495), functions 100% (83/83), branches 95.60% (631/660), statements 97.17% (516/531). This measures SDK source; the CLI is tested by executing the installed artifact. Property-test iterations are not added to the test count.

The complete final post-change aggregate passed. Actual command results:

| Command                              | Exit code / observed result                               |
| ------------------------------------ | --------------------------------------------------------- |
| `npm ci`                             | 0; lockfile install completed                             |
| `npm run format:check`               | 0                                                         |
| `npm run lint`                       | 0                                                         |
| `npm run typecheck`                  | 0; strict settings retained                               |
| `npm run test`                       | 0; 102 tests in five files                                |
| `npm run test:coverage`              | 0; all thresholds passed                                  |
| `npm run build`                      | 0; ESM, CJS, declarations and CLI                         |
| `npm run build:docs`                 | 0; ten static pages                                       |
| `npm run check:package`              | 0; publint and Are The Types Wrong                        |
| `npm run test:consumer`              | 0; fresh install, types, CLI, examples and three browsers |
| `npm run release:check`              | 0; complete ordered aggregate including audit             |
| `npm pack --dry-run`                 | 0; inspected exact ten-file package                       |
| `npm pack`                           | 0; newly created artifact                                 |
| `npm audit` / `npm audit signatures` | 0 / 0; advisory and signature checks passed               |

publint's sideEffects suggestion and npm's esbuild allow-scripts inventory warning were informational; actual builds ran successfully. No checks or compiler options were weakened to pass.

## Runtime and consumer evidence

| Environment                 | Actually executed                                                                                                                                                 |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows / Node 24.18.0      | SDK tests, builds, package validators, installed ESM/CJS, TypeScript declarations without skipLibCheck, CLI, two README examples, standalone TypeScript example   |
| Windows / Node 22.24.0      | Portable official executable; SDK test suite and fresh packed consumers including declarations, CLI, examples and three browsers                                  |
| Chromium 160.0.8195.19      | Actual headless Bitcoin/Ethereum operations; zero SDK network requests                                                                                            |
| Firefox 162.0               | Same actual operations; zero SDK network requests                                                                                                                 |
| WebKit 27.2                 | Same actual operations; zero SDK network requests                                                                                                                 |
| Native Linux / Node 22.24.0 | Existing Ubuntu WSL, portable Linux executable, isolated tarball install, ESM/CJS operations, report integrity, CLI exit codes 0–3 and bounded special-file input |

Portable Windows and Linux Node binaries were SHA-256 matched to official HTTPS checksum manifests. No system runtime was replaced, and no system dependency installation was performed. The Linux smoke run is not a full Linux build/browser validation. macOS, native Linux Node 24 and Linux browsers remain pending; the prepared CI matrix covers Node 22/24 on Ubuntu, Windows and macOS. No remote GitHub Actions success is claimed.

## Dependencies, package and availability

Runtime libraries remain bitcoinjs-lib 7.0.5, viem 2.58.14 and Zod 4.6.7, all MIT. Current registry metadata matched installed versions. The fresh consumer's runtime graph contained 43 entries including repeated dependencies, all declaring MIT. The lockfile was retained. `npm audit` reported zero advisories. `npm audit signatures` exited 0, verifying 264 installed package signatures and 103 attestations; these are supply-chain observations, not a security certification.

Public checks on 2026-12-18:

| Lookup                                               | Actual result         |
| ---------------------------------------------------- | --------------------- |
| `https://registry.npmjs.org/txguard`                 | HTTP 404, `Not found` |
| `https://registry.npmjs.org/@dansonofbass%2ftxguard` | HTTP 404, `Not found` |
| `https://api.github.com/repos/dansonofbass/txguard`  | HTTP 404              |

Successful dependency registry responses distinguish these observations from authentication/connectivity errors. Public absence does not guarantee registration rights, reserve a name, or reveal a private repository.

Final artifact: `txguard-0.1.0.tgz`, **44,409 bytes compressed**, **189,207 bytes unpacked**, ten files. SHA-256:

```text
5c49c6ce01a078a3209b5a166014ad2fc626abff8b5a05b7785d2672b6c14909
```

A new tarball is created from the reviewed build for every consumer run; no previous implementation artifact is reused. The consumer asserts exactly ten intended files: package.json, README.md, LICENSE, SECURITY.md, CHANGELOG.md, dist/index.js, dist/index.cjs, dist/index.d.ts, dist/index.d.cts and dist/cli.js. ESM and CJS declarations, CLI executable and runtime dependency resolution are tested from fresh temporary installs outside the repository.

After final packing, this exact artifact was retested in native Linux and in the complete Node 22 Windows consumer suite, including TypeScript and all three browsers. Its SHA-256 was recalculated after the final consumer repack and matched the checksum above. The final Node 24 aggregate and Node 22 consumer both reported the same 44,409-byte package.

Tracked files and packed contents were checked for credentials, private fixtures, local paths, temporary reports, caches and unrelated build artifacts. No such exposure was found. Public fixture attribution stays in tests; package dependencies retain their own licenses. The SDK does not require development dependencies at runtime.

## Workflow review and outstanding owner steps

CI uses minimal read-only contents permissions, npm ci, strict checks and a six-combination OS/runtime matrix with three browser engines. It does not expose publishing credentials or use pull_request_target. Release is workflow_dispatch-only, restricted to main, with `npm-release` environment and job-scoped `id-token: write`. Ordinary pushes and pull requests cannot publish. Both pinned Actions commits were fetched from GitHub and matched their referenced SHA.

The protected environment's required reviewers, branch protections, private vulnerability reporting, npm owner identity, package naming rights, trusted publisher and actual OIDC/provenance publication cannot be verified before owner-controlled setup. These external actions have not occurred. npm's [official requirements](https://docs.npmjs.com/trusted-publishers/) were rechecked: Node 22.14+, npm 11.5.1+, supported hosted runners, matching repository/workflow/environment, and the documented two-day first-publication window for a new trusted publisher configuration.

After explicit owner approval and an owner-authenticated GitHub CLI, verify absence before creating anything:

```sh
gh auth status
gh repo view dansonofbass/txguard
```

Only if confirmed absent and creation/push are approved:

```sh
gh repo create dansonofbass/txguard --public --source=. --remote=origin --description "Offline transaction inspection and configurable policy enforcement for Bitcoin and Ethereum."
git remote -v
git push -u origin main
```

Configure the protected environment and private reporting, then wait for actual remote CI. Do not overwrite an existing repository or remote.

Initial npm publication is separately approved, account-authenticated, and uses the reviewed tarball. PowerShell operator commands:

```powershell
npm.cmd view txguard version --registry=https://registry.npmjs.org
npm.cmd login
npm.cmd whoami
npm.cmd run release:check
npm.cmd pack --dry-run
npm.cmd pack
Get-FileHash -Algorithm SHA256 -LiteralPath ./txguard-0.1.0.tgz
npm.cmd publish ./txguard-0.1.0.tgz --access public
npm.cmd view txguard@0.1.0 version dist.integrity dist.tarball --json
```

The `publish` line is an owner action, not an instruction executed by this review. If the scoped fallback is needed, rename all package/import/consumer/documentation references and repeat validation first. No trusted publisher is assumed for an unpublished package.

Subsequent versions: configure npm publisher owner `dansonofbass`, repo `txguard`, workflow `release.yml`, environment `npm-release`; update version/lockfile/CLI/changelog, validate, and have the owner dispatch `gh workflow run release.yml --ref main --repo dansonofbass/txguard` and approve the protected environment. The workflow generates supported provenance through OIDC. Do not attempt to republish 0.1.0 to activate a new publisher.

Documentation deployment is a separate owner-approved action. Run `npm run build:docs` and deploy the contents of `docs/_site` to an approved static host. Internal links are relative. No VitePress command or hidden framework directory is needed. No deployment, hosting account or domain was created.

## Limitations and local history

No blockchain-state, signature, balance, intrinsic-gas, base-fee or consensus-acceptance validation; no execution simulation, L2 fee accounting, blob/authorization processing, PSBT v2, signing/broadcasting or custody. UTXO metadata, caller ABIs, custom rules and intended amounts require application trust. A private live result identity is not cryptographic authentication and does not isolate malicious in-process code. Missing required information remains unknown; an empty policy set remains unassessed. Experimental and unaudited status is retained.

Independent auditing, a playground and broader external runtime evidence are deferred. Those limits do not become passing checks. The owner still decides whether the documented scope and evidence justify publication.

Original history through `c4196d8` is preserved. Review commits:

- `c19f1a4` — repeat-review typed validation for report-only calls, public options and custom-rule containers, with three regressions.
- `8b97854` — previous completed review report, retained in history.

- `9aefc7b` — immutable result integrity and strict transaction boundaries.
- `e50f9eb` — adversarial and protocol-vector regressions.
- `8a94e0f` — three-browser consumers and broader runtime CI.
- `0c90db0` — static-site output and API documentation corrections.

The report-only commit follows these commits; use `git log -1 --oneline` for its hash rather than embedding a self-referential commit hash in its own contents. Handoff working-tree status: clean, verified with `git status --porcelain` after the final commit. Ignored generated artifacts and caches remain local. No remote is configured and nothing was pushed, published or deployed.
