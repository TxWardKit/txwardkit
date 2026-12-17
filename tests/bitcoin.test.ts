import { describe, it, expect } from 'vitest';
import { Transaction, Psbt } from 'bitcoinjs-lib';
import {
  inspectBitcoin,
  classifyScript,
  compareIntent,
  evaluatePolicy,
} from '../src';
import { bitcoin, script } from './fixtures';

describe('Bitcoin inspection', () => {
  it('calculates fees from caller prevouts without asserting chain state', () => {
    const f = bitcoin({ signed: true });
    const report = inspectBitcoin({
      format: 'raw',
      data: f.tx.toHex(),
      network: 'mainnet',
      prevouts: f.prevouts,
      policy: { maxFeeSats: 1000n, maxFeeRateSatsPerVbyte: 100n },
    });
    expect(report.fee.value).toBe(1000n);
    expect(report.summary).toMatchObject({
      sizeKind: 'final',
      signalsRbf: true,
      inputs: [{ provenance: 'caller-supplied' }],
    });
    expect(report.decision).toBe('passed');
  });
  it('returns unknown fees and final size without metadata', () => {
    const f = bitcoin();
    const report = inspectBitcoin({
      format: 'raw',
      data: f.tx.toHex(),
      network: 'regtest',
      policy: { maxFeeSats: 0n, maxFeeRateSatsPerVbyte: 1n },
    });
    expect(report.fee.status).toBe('unknown');
    expect(report.decision).toBe('unknown');
    expect(report.missingInformation).toContain('finalSize');
  });
  it.each(['hex', 'base64'] as const)(
    'reads PSBT %s with locally checked metadata',
    (encoding) => {
      const f = bitcoin();
      const data = encoding === 'hex' ? f.psbt.toHex() : f.psbt.toBase64();
      const report = inspectBitcoin({
        format: 'psbt',
        data,
        network: 'testnet',
      });
      expect(report.fee.value).toBe(1000n);
      expect(report.summary).toMatchObject({
        sizeKind: 'unsigned',
        outputs: [{ scriptType: 'p2wpkh' }],
      });
      expect(report.fee.provenance).toContain(
        'psbt-non-witness-utxo-locally-checked',
      );
    },
  );
  it('reads witness-only and missing PSBT UTXOs', () => {
    const f = bitcoin();
    const p = new Psbt();
    p.addInput({
      hash: f.previous.getId(),
      index: 0,
      witnessUtxo: { script: Buffer.from(script, 'hex'), value: 10000n },
    });
    p.addOutput({ script: Buffer.from(script, 'hex'), value: 9000n });
    expect(
      inspectBitcoin({ format: 'psbt', data: p.toBase64(), network: 'mainnet' })
        .fee.provenance,
    ).toContain('psbt-witness-utxo');
    const q = new Psbt();
    q.addInput({ hash: f.previous.getId(), index: 0 });
    q.addOutput({ script: Buffer.from(script, 'hex'), value: 9000n });
    expect(
      inspectBitcoin({ format: 'psbt', data: q.toBase64(), network: 'mainnet' })
        .fee.status,
    ).toBe('unknown');
  });
  it('rejects inconsistent PSBT metadata', () => {
    const f = bitcoin();
    f.psbt.data.inputs[0]!.witnessUtxo = {
      script: Buffer.from(script, 'hex'),
      value: 11000n,
    };
    expect(() =>
      inspectBitcoin({
        format: 'psbt',
        data: f.psbt.toHex(),
        network: 'mainnet',
      }),
    ).toThrow('Conflicting UTXO');
  });
  it('rejects wrong previous transaction references and indexes', () => {
    for (const index of [0, 5]) {
      const f = bitcoin();
      const p = new Psbt();
      p.addInput({
        hash: index === 0 ? '22'.repeat(32) : f.previous.getId(),
        index,
        nonWitnessUtxo: f.previous.toBuffer(),
      });
      p.addOutput({ script: Buffer.from(script, 'hex'), value: 1n });
      expect(() =>
        inspectBitcoin({ format: 'psbt', data: p.toHex(), network: 'mainnet' }),
      ).toThrow();
    }
  });
  it('rejects caller conflicts, duplicate and unused metadata', () => {
    const f = bitcoin();
    const request = {
      format: 'psbt' as const,
      data: f.psbt.toHex(),
      network: 'mainnet' as const,
    };
    expect(() =>
      inspectBitcoin({
        ...request,
        prevouts: [{ ...f.prevouts[0]!, valueSats: 1n }],
      }),
    ).toThrow('mismatch');
    expect(() =>
      inspectBitcoin({ ...request, prevouts: [...f.prevouts, ...f.prevouts] }),
    ).toThrow('Duplicate');
    expect(() =>
      inspectBitcoin({
        ...request,
        prevouts: [{ txid: '22'.repeat(32), index: 0, valueSats: 0n }],
      }),
    ).toThrow('Unreferenced');
  });
  it('blocks duplicate inputs even without a configured policy', () => {
    const f = bitcoin({ duplicate: true });
    expect(
      inspectBitcoin({ format: 'raw', data: f.tx.toHex(), network: 'mainnet' })
        .decision,
    ).toBe('blocked');
  });
  it('rejects negative fees and supply overflow', () => {
    const f = bitcoin({ output: 10001n });
    expect(() =>
      inspectBitcoin({
        format: 'psbt',
        data: f.psbt.toHex(),
        network: 'mainnet',
      }),
    ).toThrow('Negative');
    f.tx.outs[0]!.value = 2100000000000001n;
    expect(() =>
      inspectBitcoin({ format: 'raw', data: f.tx.toHex(), network: 'mainnet' }),
    ).toThrow('supply');
  });
  it.each(['', 'xx', '00', '01000000000000000000'])(
    'rejects malformed raw transaction %s',
    (data) =>
      expect(() =>
        inspectBitcoin({ format: 'raw', data, network: 'mainnet' }),
      ).toThrow(),
  );
  it.each([
    '!',
    'AAAA',
    '70736274ff01fb040200000000',
    '70736274ff01',
    '70736274fffd0100',
    '70736274ff01fffdffff',
  ])('rejects malformed or unsupported PSBT %s', (data) =>
    expect(() =>
      inspectBitcoin({ format: 'psbt', data, network: 'mainnet' }),
    ).toThrow(),
  );
  it('enforces size and item limits', () => {
    const f = bitcoin();
    expect(() =>
      inspectBitcoin({
        format: 'raw',
        data: f.tx.toHex(),
        network: 'mainnet',
        limits: { maxBytes: 1 },
      }),
    ).toThrow('limit');
    expect(() =>
      inspectBitcoin({
        format: 'raw',
        data: f.tx.toHex(),
        network: 'mainnet',
        limits: { maxItems: 1 },
      }),
    ).toThrow('limit');
  });
  it.each([
    ['76a914' + '11'.repeat(20) + '88ac', 'p2pkh'],
    ['a914' + '11'.repeat(20) + '87', 'p2sh'],
    [script, 'p2wpkh'],
    ['0020' + '11'.repeat(32), 'p2wsh'],
    ['5120' + '11'.repeat(32), 'p2tr'],
    ['6a00', 'op_return'],
    ['51', 'unknown'],
  ])('classifies %s', (value, type) =>
    expect(classifyScript(value)).toBe(type),
  );
  it('interprets addresses using explicit network context', () => {
    const f = bitcoin();
    const r = (network: 'mainnet' | 'testnet' | 'regtest') =>
      inspectBitcoin({ format: 'raw', data: f.tx.toHex(), network }).summary;
    expect(r('mainnet')).toMatchObject({
      outputs: [{ address: expect.stringMatching(/^bc1/) }],
    });
    expect(r('regtest')).toMatchObject({
      outputs: [{ address: expect.stringMatching(/^bcrt1/) }],
    });
  });
  it('compares output multiplicity and refuses to infer change', () => {
    const f = bitcoin({ extra: true });
    const r = inspectBitcoin({
      format: 'raw',
      data: f.tx.toHex(),
      network: 'mainnet',
    });
    expect(
      compareIntent(r, {
        chain: 'bitcoin',
        outputs: [{ script, valueSats: 9000n }],
      }).some((f) => f.status === 'blocked'),
    ).toBe(true);
    expect(
      compareIntent(r, {
        chain: 'bitcoin',
        outputs: [
          { script, valueSats: 9000n },
          { script, valueSats: 9000n },
        ],
        allowAdditionalOutputs: true,
      }).some((f) => f.status === 'blocked'),
    ).toBe(true);
  });
  it('evaluates Bitcoin restrictions and exact intended-transfer ratios', () => {
    const f = bitcoin({ signed: true });
    const r = inspectBitcoin({
      format: 'raw',
      data: f.tx.toHex(),
      network: 'mainnet',
      prevouts: f.prevouts,
    });
    const result = evaluatePolicy(r, {
      maxFeeSats: 999n,
      maxFeeRateSatsPerVbyte: 0n,
      expectedNetwork: 'testnet',
      allowRbf: false,
      rejectDuplicateInputs: true,
      rejectUnknownScripts: true,
      intendedRecipientAmountSats: 500n,
      maxFeeRatioBps: 10000,
      expectedOutputs: [{ script, valueSats: 9000n }],
      allowedRecipients: [],
      blockedRecipients: [],
    });
    expect(result.decision).toBe('blocked');
    expect(
      result.policyFindings.find((f) => f.ruleId === 'common.max-fee-ratio')
        ?.status,
    ).toBe('blocked');
    expect(() => evaluatePolicy(r, { maxValueWei: 1n })).toThrow(
      'Ethereum policy',
    );
  });
  it('handles unknown and OP_RETURN output destinations', () => {
    const tx = new Transaction();
    tx.addInput(new Uint8Array(32).fill(1), 0);
    tx.addOutput(Uint8Array.of(0x51), 0n);
    tx.addOutput(Uint8Array.of(0x6a), 0n);
    const r = inspectBitcoin({
      format: 'raw',
      data: tx.toHex(),
      network: 'mainnet',
      policy: { allowedRecipients: [], rejectUnknownScripts: true },
    });
    expect(r.decision).toBe('blocked');
    expect(r.policyFindings.some((f) => f.status === 'unknown')).toBe(true);
  });
});
