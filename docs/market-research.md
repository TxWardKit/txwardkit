# Market research

Research date: 2026-12-18. Versions below were read from the public npm registry `/PACKAGE/latest` endpoint. Repository source and protocol documents were inspected separately. No download counts, adoption claims or independent security conclusions are inferred from package descriptions.

| Library                                                                                                  | Observed version and capability                                                                    | Relationship to TxWardKit                                                           |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [bitcoinjs-lib](https://registry.npmjs.org/bitcoinjs-lib/latest)                                         | 7.0.5; transaction and PSBT parsing, construction and signing facilities                           | Runtime Bitcoin parser; TxWardKit supplies explicit policy and provenance reporting |
| [@scure/btc-signer](https://registry.npmjs.org/@scure%2fbtc-signer/latest)                               | 2.5.0; Bitcoin transactions, PSBT and Taproot tooling                                              | Alternative parser/signing library; useful complementary implementation reference   |
| [viem](https://registry.npmjs.org/viem/latest)                                                           | 2.58.14; typed Ethereum utilities and clients, envelope/ABI parsing                                | Runtime parser utilities only; no required client/provider                          |
| [ethers](https://registry.npmjs.org/ethers/latest)                                                       | 6.17.0; Ethereum transaction, contract and provider tooling                                        | Broad complementary SDK; avoided duplicate runtime Ethereum tooling                 |
| [@adamik/sdk](https://registry.npmjs.org/@adamik%2fsdk/latest)                                           | 1.0.5; multichain decoding and API response/intent verification                                    | Direct intent overlap; Adamik verification focuses on its response/intent workflow  |
| [@caravan/transactions](https://registry.npmjs.org/@caravan%2ftransactions/latest)                       | 1.1.0; Bitcoin fee bumping utilities                                                               | Fee-analysis overlap with a fee-bumping focus                                       |
| [@jef-ai/ceg-intent](https://registry.npmjs.org/@jef-ai%2fceg-intent/latest)                             | 0.1.1; transaction intent verification, structured signing, calldata and simulation-related checks | Direct intent overlap; broader Ethereum analysis than TxWardKit's static subset     |
| [@txfence/core](https://registry.npmjs.org/@txfence%2fcore/latest)                                       | 0.1.2; policy engine, agent orchestration, caps, approvals and intent execution                    | Direct policy overlap; larger orchestration scope                                   |
| [@metamask/transaction-controller](https://registry.npmjs.org/@metamask%2ftransaction-controller/latest) | 75.0.0; transaction approval/status lifecycle                                                      | Wallet infrastructure overlap; broader lifecycle and provider interactions          |

The practical focus is a small offline Bitcoin/Ethereum static inspection layer with exact monetary values, explicit unknowns and multiset intent comparison. Similar policy and intent products exist; this is not a first-or-only claim. Selector decoding and fee limits alone cannot establish transaction safety.

## Source study

Primary reference: [bitcoinjs-lib](https://github.com/bitcoinjs/bitcoinjs-lib). Read its package exports, `src/esm/transaction.js`, `test/transaction.spec.ts` and `CONTRIBUTING.md`. Useful principles: focused transaction modules, explicit serialization formats, fixtures, behavior-based tests and practical security limitations. TxWardKit keeps parsing delegated and adds its own original normalization and policy code.

Also read [scure-btc-signer](https://github.com/paulmillr/scure-btc-signer) package configuration, `src/transaction.ts` and `test/basic.test.ts`; [noble-curves](https://github.com/paulmillr/noble-curves) package configuration, `src/abstract/curve.ts` and `test/basic.test.ts`; [viem](https://github.com/wevm/viem) package configuration and `src/utils/transaction/parseTransaction.ts` plus its tests. Studied module boundaries, exported types, package allowlists, error handling, comments and test structure. No source code was copied. One guessed scure test path returned 404; the repository contents API subsequently identified the real `test/basic.test.ts` path for review.

Additional references: [Adamik SDK source](https://github.com/AdamikHQ/adamik-sdk), [Caravan source](https://github.com/caravan-bitcoin/caravan/tree/main/packages/transactions), [ethers source](https://github.com/ethers-io/ethers.js), [MetaMask core](https://github.com/MetaMask/core/tree/main/packages/transaction-controller).

Protocol references: [BIP174](https://bips.dev/174/), [BIP370](https://bips.dev/370/), [EIP-1559](https://eips.ethereum.org/EIPS/eip-1559), [EIP-2930](https://eips.ethereum.org/EIPS/eip-2930), [ERC-20](https://eips.ethereum.org/EIPS/eip-20).

## Name and repository checks

On 2026-12-18, the public registry lookup for `txwardkit` returned HTTP 404 (`Not found`); dependency lookups succeeded. This does not reserve the name or guarantee registration rights. The existing public repository [TxWardKit/txwardkit](https://github.com/TxWardKit/txwardkit) returned HTTP 200. Before the initial push, branch, tag and commit endpoints returned HTTP 409 (`Git Repository is empty`), and Git advertised no refs. Both the connected GitHub account and Git Credential Manager authenticated as `dansonofbass`.

## Publishing requirements

[npm trusted publishing documentation](https://docs.npmjs.com/trusted-publishers/) requires Node 22.14+ and npm 11.5.1+. A package-specific trusted publisher relationship must be configured by the owner. GitHub-hosted Actions can issue OIDC credentials with `id-token: write`; provenance is automatic for supported trusted publishing. Initial publication is documented separately because an unpublished package has no configured publisher settings. See the release checklist. No account settings were changed.
