import { it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  inspectBitcoin,
  inspectEthereum,
  evaluatePolicy,
  serializeReport,
  compareIntent,
  withIntent,
  formatReport,
} from '../src';
import { bitcoin, eth, recipient, script } from './fixtures';

it('does not silently treat unknown-chain execution gas as a complete fee', () => {
  const transaction = { ...eth, chainId: 42161 };
  const report = inspectEthereum({
    transaction,
    policy: { maxTotalSpend: 999999999n },
  });
  expect(report.decision).toBe('unknown');
  expect(report.missingInformation).toContain('totalFeeContext');
  expect(
    inspectEthereum({
      transaction: { ...eth, chainId: 11155111 },
      feeContext: 'ethereum-l1',
      policy: { maxTotalSpend: 999999999n },
    }).decision,
  ).toBe('passed');
});
it('preserves exact Bitcoin fees over integer boundaries', () => {
  fc.assert(
    fc.property(
      fc.bigInt({ min: 0n, max: 1_000_000_000_000n }),
      fc.bigInt({ min: 0n, max: 100_000_000n }),
      (output, fee) => {
        const f = bitcoin({ signed: true, input: output + fee, output });
        const report = inspectBitcoin({
          format: 'raw',
          network: 'mainnet',
          data: f.tx.toHex(),
          prevouts: f.prevouts,
        });
        expect(report.fee.value).toBe(fee);
        if (report.summary.chain !== 'bitcoin') throw new Error('Wrong chain');
        expect(report.summary.feeRate).toEqual({
          numeratorSats: fee,
          denominatorVbytes: f.tx.virtualSize(),
        });
        expect(evaluatePolicy(report, { maxFeeSats: fee }).decision).toBe(
          'passed',
        );
        if (fee > 0n)
          expect(
            evaluatePolicy(report, { maxFeeSats: fee - 1n }).decision,
          ).toBe('blocked');
      },
    ),
    { seed: 174370, numRuns: 50 },
  );
});
it('requires an identified intended Bitcoin amount for fee ratios', () => {
  const f = bitcoin();
  const report = inspectBitcoin({
    format: 'psbt',
    data: f.psbt.toBase64(),
    network: 'mainnet',
    policy: { maxFeeRatioBps: 100 },
  });
  expect(report.decision).toBe('unknown');
  expect(evaluatePolicy(report, { maxNativeAmount: 100n }).decision).toBe(
    'unknown',
  );
});
it('matches Bitcoin addresses and authorized additional outputs', () => {
  const f = bitcoin({ extra: true });
  const report = inspectBitcoin({
    format: 'raw',
    data: f.tx.toHex(),
    network: 'mainnet',
  });
  if (report.summary.chain !== 'bitcoin') throw new Error('Wrong chain');
  const address = report.summary.outputs[0]?.address;
  if (!address) throw new Error('Missing address');
  expect(
    compareIntent(report, {
      chain: 'bitcoin',
      outputs: [{ address, valueSats: 9000n }],
      allowAdditionalOutputs: true,
    }).every((f) => f.status === 'passed'),
  ).toBe(true);
  expect(
    compareIntent(report, {
      chain: 'bitcoin',
      outputs: [{ script, valueSats: 9001n }],
      allowAdditionalOutputs: true,
    })[0]?.status,
  ).toBe('blocked');
});
it('serializes intent failures, missing values, Bitcoin and recognized calldata', () => {
  const report = withIntent(inspectEthereum({ transaction: eth }), {
    chain: 'ethereum',
    valueWei: 0n,
  });
  expect(serializeReport(report, { redact: true })).toContain(
    'intent.native-value',
  );
  expect(
    formatReport(
      inspectEthereum({
        transaction: { to: recipient },
        policy: { maxFee: 0n },
      }),
    ),
  ).toContain('Missing: fee');
  const f = bitcoin({ signed: true });
  expect(
    serializeReport(
      inspectBitcoin({
        format: 'raw',
        data: f.tx.toHex(),
        network: 'mainnet',
        prevouts: f.prevouts,
      }),
    ),
  ).toContain('numeratorSats');
  expect(() =>
    serializeReport({ ...report, summary: { chain: 'ethereum' } } as never),
  ).toThrow();
  expect(() =>
    serializeReport({ ...report, decision: 'passed' } as never),
  ).toThrow('Inconsistent report');
});
it('extracts finalized PSBT size without verifying unlocking data', () => {
  const f = bitcoin();
  f.psbt.updateInput(0, { finalScriptSig: Uint8Array.of(1, 1) });
  const report = inspectBitcoin({
    format: 'psbt',
    data: f.psbt.toBase64(),
    network: 'mainnet',
  });
  expect(report.summary).toMatchObject({
    sizeKind: 'final',
    virtualSize: expect.any(Number),
  });
});
