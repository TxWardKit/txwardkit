import { describe, it, expect } from 'vitest';
import {
  serializeTransaction,
  encodeFunctionData,
  erc20Abi,
  type TransactionSerializable,
} from 'viem';
import {
  inspectEthereum,
  compareIntent,
  withIntent,
  evaluatePolicy,
} from '../src';
import { recipient, other, eth } from './fixtures';
describe('Ethereum inspection', () => {
  it('calculates maximum EIP-1559 execution-gas cost', () => {
    const r = inspectEthereum({
      transaction: {
        to: recipient,
        chainId: 1,
        value: 1000000n,
        gas: 21000n,
        maxFeePerGas: 30n,
        maxPriorityFeePerGas: 2n,
      },
    });
    expect(r.fee.value).toBe(630000n);
    expect(r.fee.kind).toBe('maximum-execution-gas');
    expect(r.summary).toMatchObject({ type: 'eip1559' });
  });
  it.each(['legacy', 'eip2930', 'eip1559'] as const)(
    'parses serialized %s transactions',
    (type) => {
      const transaction: TransactionSerializable =
        type === 'eip1559'
          ? {
              to: recipient,
              chainId: 1,
              value: eth.value,
              gas: eth.gas,
              type,
              maxFeePerGas: 10n,
              maxPriorityFeePerGas: 1n,
            }
          : type === 'eip2930'
            ? { ...eth, type, accessList: [] }
            : { ...eth, type };
      const r = inspectEthereum({
        transaction: serializeTransaction(transaction),
      });
      expect(r.fee.value).toBe(210000n);
      expect(r.summary).toMatchObject({ type, recipient });
    },
  );
  it('parses signatures without treating them as verified', () => {
    const raw = serializeTransaction(
      { ...eth, type: 'legacy' },
      { r: `0x${'11'.repeat(32)}`, s: `0x${'22'.repeat(32)}`, v: 27n },
    );
    expect(inspectEthereum({ transaction: raw }).summary).toMatchObject({
      chainId: 1,
    });
  });
  it('returns unknown when gas information is missing', () => {
    const r = inspectEthereum({
      transaction: { to: recipient },
      policy: { maxExecutionGasCostWei: 1n, allowedChainIds: [1] },
    });
    expect(r.decision).toBe('unknown');
    expect(r.missingInformation).toEqual(['fee', 'chainId', 'totalFeeContext']);
  });
  it.each([
    { gasPrice: 1n, maxFeePerGas: 2n },
    { maxPriorityFeePerGas: 3n, maxFeePerGas: 2n },
    { type: 'legacy', maxFeePerGas: 2n },
    { type: 'eip1559', gasPrice: 2n },
    { type: 'legacy', accessList: [] },
    { maxPriorityFeePerGas: 1n },
    { to: 'wrong' },
    { value: -1n },
    { value: 9007199254740992 },
    { maxFeePerGass: 1n },
    { type: 'eip4844' },
  ])('rejects invalid structured fields', (transaction) => {
    expect(() => inspectEthereum({ transaction } as never)).toThrow();
  });
  it.each([
    '0x03c0',
    '0x04c0',
    '0x05c0',
    '0xff',
    '0x',
    '0x01',
    '0x02c0',
    '0xc0',
  ])('rejects unsupported or malformed serialized data %s', (transaction) =>
    expect(() => inspectEthereum({ transaction })).toThrow(),
  );
  it.each(['transfer', 'approve', 'transferFrom'] as const)(
    'decodes ERC-20 %s',
    (method) => {
      const data =
        method === 'transferFrom'
          ? encodeFunctionData({
              abi: erc20Abi,
              functionName: method,
              args: [other, recipient, 123n],
            })
          : encodeFunctionData({
              abi: erc20Abi,
              functionName: method,
              args: [recipient, 123n],
            });
      const r = inspectEthereum({ transaction: { ...eth, data } });
      expect(r.summary).toMatchObject({
        calldataKnown: true,
        tokenCall: { method, amount: 123n },
      });
      expect(r.decision).toBe('warning');
    },
  );
  it('blocks unlimited approval and unauthorized spender', () => {
    const data = encodeFunctionData({
      abi: erc20Abi,
      functionName: 'approve',
      args: [other, (1n << 256n) - 1n],
    });
    const r = inspectEthereum({
      transaction: { ...eth, data },
      policy: {
        allowUnlimitedApprovals: false,
        allowedTokenSpenders: [recipient],
      },
    });
    expect(r.decision).toBe('blocked');
    expect(r.summary).toMatchObject({ tokenCall: { unlimitedApproval: true } });
    expect(
      compareIntent(r, { chain: 'ethereum', data }).some(
        (f) =>
          f.ruleId === 'intent.unexpected-approval' && f.status === 'blocked',
      ),
    ).toBe(true);
    expect(
      compareIntent(r, {
        chain: 'ethereum',
        data,
        tokenSpender: other,
        approvalAmount: (1n << 256n) - 1n,
      }).every((f) => f.status === 'passed'),
    ).toBe(true);
  });
  it('keeps malformed and unrecognized calldata unknown', () => {
    for (const data of ['0x01', '0xa9059cbb', '0xdeadbeef']) {
      const r = inspectEthereum({
        transaction: { ...eth, data },
        policy: {
          allowUnknownCalldata: false,
          allowUnlimitedApprovals: false,
          allowedTokenSpenders: [recipient],
        },
      });
      expect(r.decision).toBe('blocked');
      expect(r.policyFindings.some((f) => f.status === 'unknown')).toBe(true);
    }
  });
  it('uses a caller ABI only for decoding', () => {
    const abi = [
      {
        type: 'function',
        name: 'set',
        inputs: [{ type: 'uint256', name: 'value' }],
        outputs: [],
        stateMutability: 'nonpayable',
      },
    ] as const;
    const data = encodeFunctionData({ abi, functionName: 'set', args: [42n] });
    expect(
      inspectEthereum({ transaction: { ...eth, data }, abi }).summary,
    ).toMatchObject({ abiCall: { functionName: 'set', args: [42n] } });
    expect(
      inspectEthereum({ transaction: { ...eth, data: '0xdeadbeef' }, abi })
        .summary,
    ).toMatchObject({ calldataKnown: false });
  });
  it('detects contract creation and intent mismatches', () => {
    const r = inspectEthereum({
      transaction: { value: 1n },
      policy: { allowContractCreation: false },
    });
    expect(r.decision).toBe('blocked');
    const findings = compareIntent(r, {
      chain: 'ethereum',
      chainId: 1,
      recipient,
      valueWei: 2n,
      data: '0x01',
      tokenSpender: other,
      approvalAmount: 2n,
    });
    expect(findings.filter((f) => f.status === 'blocked')).toHaveLength(6);
    expect(findings.some((f) => f.status === 'unknown')).toBe(true);
    expect(
      compareIntent(r, {
        chain: 'ethereum',
        allowContractCreation: true,
      }).every((f) => f.status === 'passed'),
    ).toBe(true);
  });
  it('compares native intent and combines decisions', () => {
    const r = inspectEthereum({ transaction: eth });
    const intent = {
      chain: 'ethereum' as const,
      chainId: 1,
      recipient,
      valueWei: eth.value,
    };
    expect(withIntent(r, intent).decision).toBe('passed');
    expect(withIntent(r, { ...intent, chainId: 2 }).decision).toBe('blocked');
    expect(compareIntent(r, { chain: 'bitcoin', outputs: [] })[0]?.status).toBe(
      'blocked',
    );
  });
  it('enforces recipient, amount, gas and chain restrictions', () => {
    const r = inspectEthereum({
      transaction: eth,
      policy: {
        maxValueWei: 0n,
        maxExecutionGasCostWei: 0n,
        maxFee: 0n,
        maxNativeAmount: 0n,
        maxTotalSpend: 0n,
        allowedRecipients: [other],
        blockedRecipients: [recipient],
        allowedChainIds: [2],
        allowUnlimitedApprovals: false,
        allowedTokenSpenders: [recipient],
        allowUnknownCalldata: false,
        allowContractCreation: false,
      },
    });
    expect(r.decision).toBe('blocked');
    expect(() => evaluatePolicy(r, { maxFeeSats: 1n })).toThrow(
      'Bitcoin policy',
    );
  });
  it('limits calldata and access-list complexity', () => {
    expect(() =>
      inspectEthereum({
        transaction: { ...eth, data: '0x' + '11'.repeat(10) },
        limits: { maxBytes: 2 },
      }),
    ).toThrow('limit');
    expect(() =>
      inspectEthereum({
        transaction: {
          ...eth,
          accessList: [
            { address: recipient, storageKeys: [`0x${'11'.repeat(32)}`] },
          ],
        },
        limits: { maxItems: 1 },
      }),
    ).toThrow('limit');
    expect(() =>
      inspectEthereum({
        transaction: { gas: (1n << 256n) - 1n, gasPrice: 2n },
      }),
    ).toThrow('overflows');
  });
});
