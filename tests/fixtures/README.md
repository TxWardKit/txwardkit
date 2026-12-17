# Protocol fixtures

`bitcoinjs-transactions.json` contains the standard 1:1 transaction and P2WSH P2PK witness transaction from [bitcoinjs-lib v7.0.1 transaction fixtures](https://github.com/bitcoinjs/bitcoinjs-lib/blob/v7.0.1/test/fixtures/transaction.json). Expected weight and virtual size are preserved from that source. The upstream MIT license and copyright notice are retained in `bitcoinjs-LICENSE`.

The signed transaction in `tests/review.test.ts` is the [EIP-155 Example](https://eips.ethereum.org/EIPS/eip-155#example). Only signed transaction bytes are included; no signing material is stored or used. These tests check parsing and exact accounting, not signature verification.

Other fixtures are original synthetic MIT-licensed data built by `tests/fixtures.ts`.
