<p align="center">
  <img src="https://raw.githubusercontent.com/TxWardKit/txwardkit/main/assets/logo.png" alt="TxWardKit" width="320">
</p>

# TxWardKit

**Inspect before you sign.**

[![npm version](https://img.shields.io/npm/v/txwardkit)](https://www.npmjs.com/package/txwardkit)
[![CI](https://github.com/TxWardKit/txwardkit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/TxWardKit/txwardkit/actions/workflows/ci.yml)
[![License](https://img.shields.io/npm/l/txwardkit)](https://github.com/TxWardKit/txwardkit/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-supported-3178C6)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/node/v/txwardkit)](https://nodejs.org/)

Offline transaction inspection and configurable policy enforcement for Bitcoin and Ethereum.

TxWardKit is a TypeScript SDK and CLI for inspecting transactions, evaluating application-defined policies, and comparing transactions against expected intent before signing or broadcasting.

Inspection runs locally, using exact integer monetary arithmetic and explicit unknown results. No RPC provider, wallet connection, or private key is required.

[Documentation](https://github.com/TxWardKit/txwardkit/blob/main/docs/index.md) · [API Reference](https://github.com/TxWardKit/txwardkit/blob/main/docs/api.md) · [npm](https://www.npmjs.com/package/txwardkit) · [Changelog](https://github.com/TxWardKit/txwardkit/blob/main/CHANGELOG.md)

## Installation

```sh
npm install txwardkit
```

Using pnpm:

```sh
pnpm add txwardkit
```

Using Yarn:

```sh
yarn add txwardkit
```

## Features

- Bitcoin raw transaction and PSBT v0 inspection.
- Ethereum structured and serialized transaction inspection.
- ERC-20 transfer, approval, and transferFrom calldata decoding.
- Configurable transaction policies.
- Transaction intent comparison.
- Exact integer fee calculations.
- Structured JSON, text, and Markdown reports.
- Command-line interface.
- ESM, CommonJS, and TypeScript declarations.
- Node.js and browser support.

## Quick start

Inspect an Ethereum transaction, evaluate its policy, and compare it against the expected transaction intent.

```ts
import {
  inspectEthereum,
  withIntent,
  applicationDecision,
  serializeReport,
} from 'txwardkit';

const recipient = '0x1111111111111111111111111111111111111111';

const report = withIntent(
  inspectEthereum({
    transaction: {
      chainId: 1,
      to: recipient,
      value: 1_000_000_000_000_000_000n,
      gas: 21_000n,
      maxFeePerGas: 30_000_000_000n,
    },
    policy: {
      allowedChainIds: [1],
      maxFeeRatioBps: 200,
    },
  }),
  {
    chain: 'ethereum',
    chainId: 1,
    recipient,
    valueWei: 1_000_000_000_000_000_000n,
  },
);

console.log(applicationDecision(report)); // accept
console.log(serializeReport(report));
```

Serialized reports represent bigint values as decimal strings.

## Supported protocols

| Feature                         | Bitcoin | Ethereum |
| ------------------------------- | ------- | -------- |
| Raw transaction inspection      | Yes     | Yes      |
| Structured transaction requests | —       | Yes      |
| PSBT v0                         | Yes     | —        |
| Native fee inspection           | Yes     | Yes      |
| ERC-20 calldata                 | —       | Yes      |
| Configurable policies           | Yes     | Yes      |
| Transaction intent              | Yes     | Yes      |
| Offline inspection              | Yes     | Yes      |

## Bitcoin

```ts
import { inspectBitcoin } from 'txwardkit';

// Synthetic unsigned transaction without previous-output metadata.
const data =
  '0100000001' +
  '11'.repeat(32) +
  '0000000000ffffffff010100000000000000015100000000';

const report = inspectBitcoin({
  format: 'raw',
  data,
  network: 'mainnet',
  policy: {
    maxFeeSats: 10_000n,
  },
});

console.log(report.decision); // unknown
```

TxWardKit supports raw hexadecimal transactions and PSBT v0 in hexadecimal or Base64 format.

Supported network contexts:

- Mainnet
- Testnet
- Regtest

Fee calculations require every previous-output value, supplied through `prevouts` or PSBT metadata.

Non-witness UTXO references and conflicting metadata are checked locally. These checks do not verify blockchain state or whether an output remains unspent.

Unsigned transaction size is separate from final transaction size. Fee-rate policies return unknown until final size is available.

Unlocking data and signatures are not verified. RBF inspection reports sequence signaling rather than a relay guarantee. Outputs are never automatically classified as change.

[Bitcoin documentation](https://github.com/TxWardKit/txwardkit/blob/main/docs/index.md)

## Ethereum

TxWardKit supports structured unsigned requests and serialized transactions of the following types:

- Legacy transactions
- EIP-2930 access-list transactions
- EIP-1559 transactions

Monetary fields use `bigint`. Nonces and chain IDs use safe integers.

Maximum execution-gas cost is calculated as:

```
gas × gasPrice
```

or:

```
gas × maxFeePerGas
```

This represents maximum execution-gas cost, not the actual fee paid.

### ERC-20

Supported calldata includes:

- `transfer`
- `approve`
- `transferFrom`

A trusted caller-provided ABI can decode additional functions.

Recognized selectors produce a warning because a selector alone does not establish contract behavior, token identity, or token decimals.

Contract creation, unknown calldata, and unlimited approvals can be restricted through policies.

Blob transactions, authorization transactions, account abstraction, simulation, and L2 fee accounting are not supported.

Mainnet chain ID 1 establishes L1 context. Other chains require an explicit `feeContext: 'ethereum-l1'` request option for total-spend checks. Without it, total spend is unknown. Callers must never assert L1 context for an L2 network.

## Policies

Policies allow applications to define acceptable transaction properties before signing or broadcasting.

`definePolicy(config)` validates a strict policy configuration.

`evaluatePolicy(report, config, customRules?)` evaluates policies and returns a new report.

Common policy checks include:

- Maximum fees.
- Native transaction amounts.
- Known total native spend.
- Allowed recipients.
- Required transaction information.
- Fee ratios.

Bitcoin-specific checks include output restrictions, script types, duplicate outputs, and RBF signaling.

Ethereum-specific checks include chain IDs, spenders, approvals, and contract creation.

Misspelled keys, unsafe monetary numbers, negative values, and policies for the wrong chain are rejected.

Fee ratios use basis points and integer cross-multiplication.

For Bitcoin, callers must explicitly provide `intendedRecipientAmountSats`, excluding change. For Ethereum, only positive native amounts are comparable with gas costs. Token base units are never compared with wei.

### Policy decisions

| Decision       | Meaning                             |
| -------------- | ----------------------------------- |
| `passed`       | Applicable required checks passed   |
| `blocked`      | A required policy check failed      |
| `unknown`      | Required information is unavailable |
| `not_assessed` | No applicable checks were evaluated |

Warnings remain visible in inspection reports.

`applicationDecision` rejects required unknowns by default. Applications must explicitly opt out of this behavior.

Passing selected policies does not establish universal transaction safety.

[Policy reference](https://github.com/TxWardKit/txwardkit/blob/main/docs/policies.md)

## Transaction intent

Transaction intent describes what an application expects a transaction to contain.

`compareIntent(report, intent)` compares the inspected transaction against the expected intent and returns findings.

`withIntent(report, intent)` incorporates those findings into the report decision.

Bitcoin intent comparison supports exact output values, scripts or addresses, and output counts. Additional outputs require explicit authorization.

Ethereum intent comparison supports supplied chain IDs, recipients, native values, calldata, and approvals.

Absent calldata intent means empty calldata. Approvals require an explicit expected amount.

## Inspection reports

Inspection reports and summaries are immutable live SDK results.

Pass them directly to policy, intent, and decision functions from the same loaded SDK entry.

Copied or deserialized report objects are rejected. Inspect the original transaction again after transport.

JSON reports are review records, not authorization tokens.

## CLI

Run the CLI without installing it globally:

```sh
npx txwardkit --help
```

Or install it globally:

```sh
npm install -g txwardkit
```

Inspect a Bitcoin PSBT:

```sh
txwardkit inspect bitcoin --psbt-file transaction.psbt --network mainnet
```

Inspect a raw Bitcoin transaction:

```sh
txwardkit inspect bitcoin --hex-file transaction.hex --network mainnet
```

Inspect an Ethereum transaction with a policy:

```sh
txwardkit inspect ethereum --file transaction.json --policy policy.json --format json
```

Use `-` as the transaction path to read from stdin.

Supported output formats:

- `json`
- `text`
- `markdown`

Monetary JSON fields must be canonical decimal strings.

### Exit codes

| Code | Meaning                          |
| ---- | -------------------------------- |
| 0    | Passing or warning               |
| 1    | Blocked                          |
| 2    | Unknown or not assessed          |
| 3    | Invalid input or execution error |

[CLI reference](https://github.com/TxWardKit/txwardkit/blob/main/docs/cli.md)

## Supported environments

| Environment | Support                                |
| ----------- | -------------------------------------- |
| Node.js 22  | 22.14.0 and later within the 22.x line |
| Node.js 24  | Supported                              |
| TypeScript  | Included declarations                  |
| ES Modules  | Supported                              |
| CommonJS    | Supported                              |
| Browsers    | Supported through bundling             |
| Windows     | CI tested                              |
| Linux       | CI tested                              |
| macOS       | CI tested                              |

The SDK has no filesystem or provider requirement and can be bundled for browsers.

[CI results](https://github.com/TxWardKit/txwardkit/actions)

## Documentation

- [Getting started](https://github.com/TxWardKit/txwardkit/blob/main/docs/index.md)
- [API reference](https://github.com/TxWardKit/txwardkit/blob/main/docs/api.md)
- [Policy reference](https://github.com/TxWardKit/txwardkit/blob/main/docs/policies.md)
- [CLI reference](https://github.com/TxWardKit/txwardkit/blob/main/docs/cli.md)
- [Threat model](https://github.com/TxWardKit/txwardkit/blob/main/docs/threat-model.md)
- [Changelog](https://github.com/TxWardKit/txwardkit/blob/main/CHANGELOG.md)

## Security

TxWardKit is an experimental library and has not undergone an independent security audit.

TxWardKit does not:

- Sign or broadcast transactions.
- Request private keys or seed phrases.
- Simulate transaction execution.
- Check account balances or blockchain state.
- Verify signatures or consensus rules.
- Guarantee transaction safety.

Treat transaction metadata, ABIs, policy settings, and expected intent as security-sensitive input.

Full raw transactions are not included in inspection reports.

See the [security policy](https://github.com/TxWardKit/txwardkit/blob/main/SECURITY.md) and [threat model](https://github.com/TxWardKit/txwardkit/blob/main/docs/threat-model.md) before integrating TxWardKit into security-sensitive applications.

## Development

```sh
git clone https://github.com/TxWardKit/txwardkit.git
cd txwardkit
npm ci
npm test
npm run build
```

Run the release validation suite:

```sh
npm run release:check
```

Build the static documentation:

```sh
npm run build:docs
```

The documentation build is generated in `docs/_site`.

## Contributing

Bug reports, documentation improvements, and focused contributions are welcome.

Read the [contribution guidelines](https://github.com/TxWardKit/txwardkit/blob/main/CONTRIBUTING.md) before opening a pull request.

Report bugs through [GitHub Issues](https://github.com/TxWardKit/txwardkit/issues). Security vulnerabilities should be reported according to the security policy.

## Maintainer

Maintained by [dansonofbass](https://github.com/dansonofbass) under the [TxWardKit organization](https://github.com/TxWardKit).

## License

[MIT](https://github.com/TxWardKit/txwardkit/blob/main/LICENSE).
