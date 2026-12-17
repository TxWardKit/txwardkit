# TxGuard

Inspect before you sign.

TxGuard inspects Bitcoin and Ethereum transactions and evaluates application-defined policies before signing or broadcasting. Inspection runs locally, using exact integer monetary arithmetic and explicit unknown results.

Version 0.1.0 is experimental and has not received an independent security audit. The package is prepared for publication; it is not yet published.

Inspection reports and summaries are immutable live SDK results. Pass them directly to policy, intent and decision functions from the same loaded SDK entry. Copied or deserialized report objects are rejected; inspect the original transaction again after transport. JSON reports are review records, not authorization tokens.

## Installation

For the local release candidate:

```sh
npm install ./txguard-0.1.0.tgz
```

After owner-controlled publication, install with `npm install txguard` (or the scoped fallback if selected).

## Usage

```js
import {
  inspectEthereum,
  withIntent,
  applicationDecision,
  serializeReport,
} from 'txguard';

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
    policy: { allowedChainIds: [1], maxFeeRatioBps: 200 },
  }),
  {
    chain: 'ethereum',
    chainId: 1,
    recipient,
    valueWei: 1_000_000_000_000_000_000n,
  },
);

console.log(applicationDecision(report)); // accept
console.log(serializeReport(report)); // bigint values become decimal strings
```

## Bitcoin

```js
import { inspectBitcoin } from 'txguard';

// Synthetic unsigned transaction; previous outputs are deliberately omitted.
const data =
  '0100000001' +
  '11'.repeat(32) +
  '0000000000ffffffff010100000000000000015100000000';
const report = inspectBitcoin({
  format: 'raw',
  data,
  network: 'mainnet',
  policy: { maxFeeSats: 10_000n },
});
console.log(report.decision); // unknown
```

Raw hexadecimal transactions and PSBT v0 hexadecimal/Base64 are supported. Provide explicit `mainnet`, `testnet`, or `regtest` context. Fees require every previous-output value, supplied through `prevouts` or PSBT metadata. Non-witness UTXO references and conflicting metadata are checked locally. These checks do not verify blockchain state or unspentness.

Unsigned size is separate from final size. Fee-rate policies return unknown until final size is available. Unlocking data and signatures are not verified. RBF reports sequence signaling, not a relay guarantee. Outputs are never automatically labeled change.

## Ethereum

Structured unsigned requests and serialized legacy, EIP-2930, and EIP-1559 transactions are supported. Monetary fields use `bigint`; nonce and chain ID use safe integers. Gas cost is `gas × gasPrice` or `gas × maxFeePerGas`, representing maximum execution-gas cost rather than actual fees.

ERC-20 `transfer`, `approve`, and `transferFrom` calldata is decoded. Recognized selectors produce a visible warning: a selector does not establish contract behavior, token identity, or decimals. A trusted caller ABI can decode additional functions. Contract creation, unknown calldata, and unlimited approvals can be restricted.

Blob transactions, authorization transactions, account abstraction, simulation, and L2 fee accounting are unsupported. Mainnet chain ID 1 establishes L1 context; other chains require an explicit `feeContext: 'ethereum-l1'` request option for total-spend checks. Without it, total spend is unknown. The caller must never assert L1 context for an L2.

## Policies

`definePolicy(config)` validates a strict configuration. `evaluatePolicy(report, config, customRules?)` returns a new report. Misspelled keys, unsafe monetary numbers, negative values, and policies for the wrong chain are rejected.

Common limits cover fees, native amounts, known total native spend, recipients, required information, and fee ratios. Chain-specific policies cover Bitcoin outputs, scripts, duplicates and RBF, and Ethereum chain IDs, spenders, approvals and creation. See [policy reference](docs/policies.md).

Ratios use basis points and integer cross-multiplication. For Bitcoin, supply `intendedRecipientAmountSats` explicitly, excluding change. For Ethereum, only positive native amounts are comparable with gas costs. Token base units never enter a wei ratio.

Any required blocked finding blocks the report; any required unknown prevents a passing decision. Warnings remain visible. Empty or entirely inapplicable checks return `not_assessed`. `applicationDecision` rejects required unknowns by default; an application must explicitly opt out. Passing selected policies does not establish universal transaction safety.

## Transaction intent

`compareIntent(report, intent)` returns findings. `withIntent(report, intent)` combines them into the report decision. Bitcoin intents match exact values, scripts or addresses, and output counts. Additional outputs require explicit authorization. Ethereum intents compare supplied chain IDs, recipients, native values, calldata and approvals. Absent calldata intent means empty calldata; approvals require an explicit expected amount.

## CLI

```sh
txguard --help
txguard inspect bitcoin --psbt-file transaction.psbt --network mainnet
txguard inspect bitcoin --hex-file transaction.hex --network mainnet
txguard inspect ethereum --file transaction.json --policy policy.json --format json
```

Use `-` as the transaction path for stdin. Outputs: `json`, `text`, `markdown`. Monetary JSON fields must be canonical decimal strings. Exit codes: 0 passing or warning, 1 blocked, 2 unknown or not assessed, 3 invalid input or execution error. See [CLI guide](docs/cli.md).

## Supported environments

The SDK exports ESM, CommonJS, and corresponding TypeScript declarations. Node.js 22.14+ and 24 LTS are the intended supported lines. The SDK has no filesystem or provider requirement and can be bundled for browsers. See [engineering results](ENGINEERING_REPORT.md) for environments actually tested locally; CI results are separate.

## Security considerations

TxGuard does not sign, broadcast, simulate execution, check balances, or validate consensus rules. No private keys or seed phrases are needed. Treat transaction metadata, ABIs, policy settings and intent as security-sensitive input. Full raw transactions are not included in reports. See [SECURITY.md](SECURITY.md) and the [threat model](docs/threat-model.md).

## Documentation and contributing

Start with [the guides](docs/index.md) and [API reference](docs/api.md). `npm run build:docs` creates a static site in `docs/_site`. Development and validation instructions are in [CONTRIBUTING.md](CONTRIBUTING.md). The [release checklist](RELEASE_CHECKLIST.md) describes owner-controlled publication.

## License

[MIT](LICENSE).
