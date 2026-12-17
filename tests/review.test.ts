import { it, expect } from 'vitest';
import { encodeFunctionData, erc20Abi } from 'viem';
import {
  inspectBitcoin,
  inspectEthereum,
  evaluatePolicy,
  applicationDecision,
  compareIntent,
  withIntent,
  serializeReport,
  formatReport,
  parseJsonInput,
  TxWardKitError,
} from '../src';
import { bitcoin, eth, recipient, script } from './fixtures';
import { finding } from '../src/reporting';
import vectors from './fixtures/bitcoinjs-transactions.json';
import { Psbt } from 'bitcoinjs-lib';

it('rejects a live summary used where withIntent requires a full report', () => {
  const report = inspectEthereum({ transaction: eth });
  expect(() =>
    withIntent(report.summary as never, { chain: 'ethereum' }),
  ).toThrow(TxWardKitError);
  expect(
    withIntent(report, { chain: 'ethereum', valueWei: eth.value }).decision,
  ).toBe('passed');
});
it('validates decision and reporting options at JavaScript boundaries', () => {
  const report = inspectEthereum({
    transaction: { to: recipient },
    policy: { maxFee: 1n },
  });
  for (const options of [
    null,
    { rejectUnknown: 'false' },
    { rejectUnkown: false },
  ])
    expect(() => applicationDecision(report, options as never)).toThrow(
      TxWardKitError,
    );
  for (const options of [null, { redact: 'false' }, { redcat: true }])
    expect(() => serializeReport(report, options as never)).toThrow(
      TxWardKitError,
    );
  expect(() => formatReport(report, 'json' as never)).toThrow(TxWardKitError);
  expect(applicationDecision(report)).toBe('reject');
  expect(applicationDecision(report, { rejectUnknown: false })).toBe('accept');
});
it('rejects malformed custom-rule containers with typed input errors', () => {
  const report = inspectEthereum({ transaction: eth });
  for (const rules of [
    null,
    {},
    [false],
    Array.from(
      { length: 10001 },
      () => () => finding('app.limit', 'passed', 'Within limit'),
    ),
  ])
    expect(() => evaluatePolicy(report, {}, rules as never)).toThrow(
      TxWardKitError,
    );
  expect(
    evaluatePolicy(report, {}, [
      () => finding('app.limit', 'passed', 'Within limit'),
    ]).decision,
  ).toBe('passed');
});

it('rejects negative decoded output values before creating a report', () => {
  const f = bitcoin();
  const raw = f.tx.toHex().replace('2823000000000000', 'ffffffffffffffff');
  expect(raw).not.toBe(f.tx.toHex());
  expect(() =>
    inspectBitcoin({ format: 'raw', data: raw, network: 'mainnet' }),
  ).toThrow(TxWardKitError);
  const p = new Psbt();
  p.addInput({
    hash: '11'.repeat(32),
    index: 0,
    witnessUtxo: { value: -1n, script: Buffer.from(script, 'hex') },
  });
  p.addInput({ hash: '22'.repeat(32), index: 0 });
  p.addOutput({ value: 0n, script: Buffer.from(script, 'hex') });
  expect(() =>
    inspectBitcoin({ format: 'psbt', data: p.toHex(), network: 'mainnet' }),
  ).toThrow(TxWardKitError);
});
it('rejects nonminimal witness UTXO script lengths inside a canonical PSBT map', () => {
  const f = bitcoin();
  const before = '01011f102700000000000016';
  const data = f.psbt.toHex().replace(before, '0101211027000000000000fd1600');
  expect(data).not.toBe(f.psbt.toHex());
  expect(() =>
    inspectBitcoin({ format: 'psbt', data, network: 'mainnet' }),
  ).toThrow('Noncanonical');
});

it.each(vectors)(
  'matches upstream Bitcoin size accounting: $description',
  (vector) => {
    const report = inspectBitcoin({
      format: 'raw',
      data: vector.hex,
      network: 'mainnet',
    });
    expect(report.summary).toMatchObject({
      weight: vector.weight,
      virtualSize: vector.virtualSize,
      outputTotal: BigInt(vector.outputTotal),
      sizeKind: 'final',
    });
    expect(report.fee.status).toBe('unknown');
  },
);

it('rejects copied or altered reports at every decision boundary', () => {
  const original = inspectEthereum({
    transaction: eth,
    policy: { maxFee: 1n },
  });
  const copy = {
    ...original,
    summary: { ...original.summary, fee: 0n },
    fee: { ...original.fee, value: 0n },
    policyFindings: [],
    decision: 'not_assessed' as const,
  };
  expect(() => evaluatePolicy(copy, { maxFee: 1n })).toThrow(TxWardKitError);
  const findings = original.policyFindings.map((f) => ({
    ...f,
    status: 'passed' as const,
  }));
  const forged = {
    ...original,
    policyFindings: findings,
    decision: 'passed' as const,
  };
  expect(() => applicationDecision(forged)).toThrow(TxWardKitError);
  expect(() => withIntent(forged, { chain: 'ethereum' })).toThrow(
    TxWardKitError,
  );
  expect(() =>
    compareIntent({ ...original.summary }, { chain: 'ethereum' }),
  ).toThrow(TxWardKitError);
  expect(() => serializeReport(forged)).toThrow(TxWardKitError);
  expect(applicationDecision(original)).toBe('reject');
  expect(() => Reflect.construct(original.constructor, [])).toThrow(
    TxWardKitError,
  );
  expect(() =>
    applicationDecision(
      Object.assign(Object.create(Object.getPrototypeOf(original)), forged),
    ),
  ).toThrow(TxWardKitError);
});
it('freezes nested findings and summaries without retaining mutable caller evidence', () => {
  const evidence = { nested: { value: 10n } };
  const original = inspectEthereum({ transaction: eth });
  const report = evaluatePolicy(original, {}, [
    () => finding('app.limit', 'blocked', 'Application limit', evidence),
  ]);
  evidence.nested.value = 0n;
  expect(report.policyFindings[0]?.evidence).toEqual({
    nested: { value: 10n },
  });
  expect(() => Object.assign(report.summary, { fee: 0n })).toThrow(TypeError);
  expect(() => report.policyFindings.splice(0)).toThrow(TypeError);
  expect(applicationDecision(report)).toBe('reject');
  expect(evaluatePolicy(original, { maxFee: 300000n }).decision).toBe('passed');
});
it('rejects byte encodings normalized permissively by upstream Bitcoin parsers', () => {
  const f = bitcoin();
  const raw = f.tx.toHex().replace(/^0100000001/, '01000000fd0100');
  expect(() =>
    inspectBitcoin({
      format: 'raw',
      data: raw,
      network: 'mainnet',
      policy: { allowRbf: true },
    }),
  ).toThrow('Noncanonical');
  expect(() =>
    inspectBitcoin({
      format: 'psbt',
      data: f.psbt.toHex() + '00',
      network: 'mainnet',
      policy: { maxFeeSats: 2000n },
    }),
  ).toThrow('trailing data');
  expect(() =>
    inspectBitcoin({
      format: 'psbt',
      data: f.psbt.toHex() + '010100',
      network: 'mainnet',
    }),
  ).toThrow();
});
it.each(['01010100', '010201', 'fd01000101', '00ff'])(
  'rejects malformed finalized witness %s',
  (hex) => {
    const f = bitcoin();
    f.psbt.updateInput(0, { finalScriptWitness: Buffer.from(hex, 'hex') });
    expect(() =>
      inspectBitcoin({
        format: 'psbt',
        data: f.psbt.toBase64(),
        network: 'mainnet',
        policy: { maxFeeRateSatsPerVbyte: 100n },
      }),
    ).toThrow(TxWardKitError);
  },
);
it('preserves unknown final size and reports canonical finalized witness size', () => {
  const f = bitcoin();
  f.psbt.updateInput(0, { finalScriptWitness: Uint8Array.of(1, 1, 1) });
  const report = inspectBitcoin({
    format: 'psbt',
    data: f.psbt.toHex(),
    network: 'mainnet',
    policy: { maxFeeRateSatsPerVbyte: 100n },
  });
  expect(report.summary).toMatchObject({
    sizeKind: 'final',
    virtualSize: f.psbt.extractTransaction(true).virtualSize(),
  });
  expect(report.decision).toBe('passed');
});
it('keeps noncanonical ERC-20 address padding unrecognized even with a trusted ABI', () => {
  const valid = encodeFunctionData({
    abi: erc20Abi,
    functionName: 'approve',
    args: [recipient, 1n],
  });
  const data = valid.slice(0, 10) + 'ff'.repeat(12) + valid.slice(34);
  const report = inspectEthereum({
    transaction: { ...eth, data },
    abi: erc20Abi,
    policy: {
      allowUnknownCalldata: false,
      allowedTokenSpenders: [recipient],
      allowUnlimitedApprovals: false,
    },
  });
  expect(report.summary).toMatchObject({ calldataKnown: false });
  expect(
    report.summary.chain === 'ethereum' && report.summary.tokenCall,
  ).toBeUndefined();
  expect(report.decision).toBe('blocked');
  expect(
    report.policyFindings.find(
      (f) => f.ruleId === 'ethereum.unlimited-approval',
    )?.status,
  ).toBe('unknown');
});
it('validates recipient policy addresses rather than silently accepting typos', () => {
  const report = inspectEthereum({ transaction: eth });
  expect(() =>
    evaluatePolicy(report, { blockedRecipients: ['not-an-address'] }),
  ).toThrow(TxWardKitError);
  const f = bitcoin();
  const btc = inspectBitcoin({
    format: 'raw',
    data: f.tx.toHex(),
    network: 'mainnet',
  });
  expect(() =>
    evaluatePolicy(btc, { blockedRecipients: ['not-an-address'] }),
  ).toThrow(TxWardKitError);
  if (btc.summary.chain !== 'bitcoin') throw new Error('Wrong chain');
  const address = btc.summary.outputs[0]?.address;
  if (!address) throw new Error('Missing address');
  expect(
    evaluatePolicy(btc, { blockedRecipients: [address.toUpperCase()] })
      .decision,
  ).toBe('blocked');
  expect(
    compareIntent(btc, {
      chain: 'bitcoin',
      outputs: [{ address: address.toUpperCase(), valueSats: 9000n }],
    }).every((f) => f.status === 'passed'),
  ).toBe(true);
  expect(() =>
    compareIntent(btc, {
      chain: 'bitcoin',
      outputs: [{ address: 'invalid', valueSats: 9000n }],
    }),
  ).toThrow(TxWardKitError);
});
it('rejects duplicate JSON keys including equivalent escaped names', () => {
  for (const text of [
    '{"maxFee":"1","maxFee":"999999"}',
    '{"maxFee":"1","max\\u0046ee":"2"}',
    '{"x":{"a":1,"a":2}}',
  ])
    expect(() => parseJsonInput(text)).toThrow('Duplicate JSON key');
  expect(
    parseJsonInput(
      JSON.stringify({ a: { x: 1 }, b: [{ x: 2 }], c: '{"x":3}' }),
    ),
  ).toEqual({ a: { x: 1 }, b: [{ x: 2 }], c: '{"x":3}' });
});
it('matches large output multisets without treating repeated amounts as interchangeable', () => {
  const f = bitcoin();
  for (let i = 0; i < 1000; i++)
    f.tx.addOutput(Buffer.from(script, 'hex'), BigInt(i));
  const report = inspectBitcoin({
    format: 'raw',
    data: f.tx.toHex(),
    network: 'mainnet',
  });
  const outputs = [
    { script, valueSats: 9000n },
    ...Array.from({ length: 1000 }, (_, i) => ({
      script,
      valueSats: BigInt(i),
    })),
  ];
  expect(
    compareIntent(report, { chain: 'bitcoin', outputs }).every(
      (f) => f.status === 'passed',
    ),
  ).toBe(true);
  outputs[1] = { script, valueSats: 99999n };
  expect(
    compareIntent(report, { chain: 'bitcoin', outputs })
      .filter((f) => f.status === 'blocked')
      .map((f) => f.ruleId),
  ).toEqual(['intent.expected-output', 'intent.unexpected-outputs']);
});
it('decodes the signed EIP-155 example with exact maximum execution-gas cost', () => {
  // EIP-155 Example; signed transaction only, without signing material.
  const transaction =
    '0xf86c098504a817c800825208943535353535353535353535353535353535353535880de0b6b3a76400008025a028ef61340bd939bc2195fe537567866003e1a15d3c71ff63e1590620aa636276a067cbe9d8997f761aecb703304b3800ccf555c9f3dc64214b297fb1966a3b6d83';
  const report = inspectEthereum({
    transaction,
    policy: { maxExecutionGasCostWei: 420000000000000n, allowedChainIds: [1] },
  });
  expect(report.summary).toMatchObject({
    nonce: 9,
    recipient: '0x3535353535353535353535353535353535353535',
    value: 1000000000000000000n,
    gas: 21000n,
  });
  expect(report.fee.value).toBe(420000000000000n);
  expect(report.decision).toBe('passed');
});
