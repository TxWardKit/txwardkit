import { it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  inspectEthereum,
  evaluatePolicy,
  definePolicy,
  applicationDecision,
  serializeReport,
  formatReport,
  parseJsonInput,
  policySchema,
  compareIntent,
} from '../src';
import { aggregate, finding } from '../src/reporting';
import { eth, recipient } from './fixtures';

it('uses exact cross multiplication at ratio boundaries', () => {
  fc.assert(
    fc.property(
      fc.bigInt({ min: 1n, max: 10n ** 40n }),
      fc.integer({ min: 0, max: 100000 }),
      (value, bps) => {
        const fee = (value * BigInt(bps)) / 10000n;
        const run = (gasPrice: bigint) =>
          inspectEthereum({
            transaction: { to: recipient, value, gas: 1n, gasPrice },
            policy: { maxFeeRatioBps: bps },
          }).decision;
        expect(run(fee)).toBe('passed');
        expect(run(fee + 1n)).toBe('blocked');
      },
    ),
    { seed: 140174, numRuns: 100 },
  );
});
it('does not compare gas wei to token base units or zero native value', () => {
  expect(
    inspectEthereum({
      transaction: { to: recipient, value: 0n },
      policy: { maxFeeRatioBps: 1 },
    }).policyFindings[0]?.status,
  ).toBe('not_applicable');
  expect(
    inspectEthereum({
      transaction: { to: recipient, value: 1n },
      policy: { maxFeeRatioBps: 1 },
    }).decision,
  ).toBe('unknown');
});
it('aggregates required unknowns, warnings, optional failures and empty checks', () => {
  expect(aggregate([])).toBe('not_assessed');
  expect(aggregate([finding('x', 'not_applicable', '')])).toBe('not_assessed');
  expect(
    aggregate([finding('x', 'passed', ''), finding('y', 'unknown', '')]),
  ).toBe('unknown');
  expect(
    aggregate([finding('x', 'unknown', ''), finding('y', 'blocked', '')]),
  ).toBe('blocked');
  expect(aggregate([{ ...finding('x', 'unknown', ''), required: false }])).toBe(
    'warning',
  );
  expect(aggregate([finding('x', 'warning', '')])).toBe('warning');
  const r = inspectEthereum({
    transaction: eth,
    policy: {
      requiredInformation: ['finalSize', 'fee', 'chainId', 'recipient'],
    },
  });
  expect(applicationDecision(r)).toBe('reject');
  expect(applicationDecision(r, { rejectUnknown: false })).toBe('accept');
  expect(applicationDecision(inspectEthereum({ transaction: eth }))).toBe(
    'not_assessed',
  );
  expect(
    applicationDecision(
      inspectEthereum({ transaction: eth, policy: { maxFee: 0n } }),
    ),
  ).toBe('reject');
});
it('rejects misspelled policies and unsafe runtime values', () => {
  for (const p of [
    { maxFe: 1n },
    { maxFee: 1 },
    { maxFee: -1n },
    { maxFeeRatioBps: 0.5 },
    { maxFee: 1n << 256n },
    { allowedChainIds: [Number.MAX_SAFE_INTEGER + 1] },
  ])
    expect(() => definePolicy(p as never)).toThrow();
});
it('parses versioned JSON policies with canonical decimal monetary strings', () => {
  expect(
    policySchema.parse(parseJsonInput('{"schemaVersion":"1","maxFee":"123"}'))
      .maxFee,
  ).toBe(123n);
  for (const value of ['1', '"01"', '"-1"', '"1.2"', 'null', '"1e5"'])
    expect(() => parseJsonInput(`{"maxFee":${value}}`)).toThrow();
  for (const text of ['{', '{"__proto__":{}}', '{"constructor":{}}'])
    expect(() => parseJsonInput(text)).toThrow();
  expect(() => parseJsonInput(' '.repeat(2000001))).toThrow('limit');
});
it('serializes deterministic reports and preserves large integers', () => {
  const report = inspectEthereum({
    transaction: { ...eth, value: 10n ** 50n },
    policy: { maxFee: 300000n },
  });
  const a = serializeReport(report);
  expect(serializeReport(report)).toBe(a);
  expect(a).toContain((10n ** 50n).toString());
  expect(JSON.parse(a).fee.value).toBe('210000');
  expect(serializeReport(report, { redact: true })).not.toContain(recipient);
  expect(formatReport(report)).toContain('210000 wei');
  expect(formatReport(report, 'markdown')).toMatch(/^## /);
  expect(() =>
    serializeReport({ ...report, schemaVersion: '2' } as never),
  ).toThrow();
});
it('evaluates custom synchronous rules and protects input from mutation', () => {
  const report = inspectEthereum({ transaction: eth });
  const r = evaluatePolicy(report, {}, [
    (tx) => {
      if (tx.chain === 'ethereum') Object.assign(tx, { value: 0n });
      return finding('custom.limit', 'blocked', 'Application restriction');
    },
  ]);
  expect(r.decision).toBe('blocked');
  expect(report.summary).toMatchObject({ value: eth.value });
  expect(() =>
    evaluatePolicy(report, {}, [
      () => {
        throw new Error('private details');
      },
    ]),
  ).toThrow('Custom policy failed');
  expect(() =>
    evaluatePolicy(report, {}, [(() => ({ status: 'passed' })) as never]),
  ).toThrow('Custom policy failed');
});
it('validates intents at runtime', () => {
  const r = inspectEthereum({ transaction: eth });
  expect(() =>
    compareIntent(r, { chain: 'ethereum', valueWei: 1 } as never),
  ).toThrow();
  expect(() =>
    compareIntent(r, {
      chain: 'bitcoin',
      outputs: [{ valueSats: 1n }],
    } as never),
  ).toThrow();
});
it('has no provider or fetch requirement', () => {
  const previous = globalThis.fetch;
  globalThis.fetch = () => {
    throw new Error('Unexpected network access');
  };
  try {
    expect(
      inspectEthereum({ transaction: eth, policy: { maxFee: 300000n } })
        .decision,
    ).toBe('passed');
  } finally {
    globalThis.fetch = previous;
  }
});
