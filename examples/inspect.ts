import { inspectEthereum, applicationDecision } from 'txwardkit';
const report = inspectEthereum({
  transaction: {
    chainId: 1,
    to: '0x1111111111111111111111111111111111111111',
    value: 1000000n,
    gas: 21000n,
    gasPrice: 10n,
  },
  policy: { maxFee: 300000n },
});
if (applicationDecision(report) !== 'accept')
  throw new Error('Policy rejected transaction');
