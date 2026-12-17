import { z } from 'zod';
import { isAddress } from 'viem';
import { TxWardKitError } from './errors';

export const amount = z
  .bigint()
  .min(0n)
  .max((1n << 256n) - 1n);
const count = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const hex = z.string().regex(/^0x(?:[a-fA-F0-9]{2})*$/);
export const scriptHex = z.string().regex(/^(?:[a-fA-F0-9]{2})*$/);
export const address = z
  .string()
  .refine((v) => isAddress(v), 'Invalid Ethereum address');
export const network = z.enum(['mainnet', 'testnet', 'regtest']);
export const limitsSchema = z.strictObject({
  maxBytes: count.min(1).max(10_000_000).default(1_000_000),
  maxItems: count.min(1).max(100_000).default(10_000),
});
export const expectedOutput = z
  .strictObject({
    address: z.string().min(1).optional(),
    script: scriptHex.optional(),
    valueSats: amount.max(2_100_000_000_000_000n),
  })
  .refine(
    (v) => (v.address === undefined) !== (v.script === undefined),
    'Specify address or script',
  );
export const policySchema = z.strictObject({
  schemaVersion: z.literal('1').optional(),
  maxFee: amount.optional(),
  maxNativeAmount: amount.optional(),
  maxTotalSpend: amount.optional(),
  maxFeeRatioBps: count.optional(),
  allowedRecipients: z.array(z.string().min(1)).max(10000).optional(),
  blockedRecipients: z.array(z.string().min(1)).max(10000).optional(),
  expectedNetwork: network.optional(),
  requiredInformation: z
    .array(z.enum(['fee', 'chainId', 'recipient', 'finalSize']))
    .max(4)
    .optional(),
  maxFeeSats: amount.optional(),
  maxFeeRateSatsPerVbyte: amount.optional(),
  intendedRecipientAmountSats: amount.optional(),
  expectedOutputs: z.array(expectedOutput).max(10000).optional(),
  allowAdditionalOutputs: z.boolean().optional(),
  rejectUnknownScripts: z.boolean().optional(),
  rejectDuplicateInputs: z.boolean().optional(),
  allowRbf: z.boolean().optional(),
  maxExecutionGasCostWei: amount.optional(),
  maxValueWei: amount.optional(),
  allowedChainIds: z.array(count.min(1)).max(10000).optional(),
  allowedTokenSpenders: z.array(address).max(10000).optional(),
  allowUnlimitedApprovals: z.boolean().optional(),
  allowUnknownCalldata: z.boolean().optional(),
  allowContractCreation: z.boolean().optional(),
});
export type Policy = z.infer<typeof policySchema>;
export const ethereumTransaction = z
  .strictObject({
    type: z.enum(['legacy', 'eip2930', 'eip1559']).optional(),
    chainId: count.min(1).optional(),
    to: address.optional(),
    value: amount.optional(),
    nonce: count.optional(),
    gas: amount.optional(),
    gasPrice: amount.optional(),
    maxFeePerGas: amount.optional(),
    maxPriorityFeePerGas: amount.optional(),
    data: hex.optional(),
    accessList: z
      .array(
        z.strictObject({
          address,
          storageKeys: z.array(hex.refine((v) => v.length === 66)).max(10000),
        }),
      )
      .max(10000)
      .optional(),
  })
  .superRefine((t, ctx) => {
    if (
      (t.gasPrice !== undefined &&
        (t.maxFeePerGas !== undefined ||
          t.maxPriorityFeePerGas !== undefined)) ||
      (t.type !== undefined &&
        t.type !== 'eip1559' &&
        (t.maxFeePerGas !== undefined ||
          t.maxPriorityFeePerGas !== undefined)) ||
      (t.type === 'eip1559' && t.gasPrice !== undefined) ||
      (t.type === 'legacy' && t.accessList !== undefined) ||
      (t.maxPriorityFeePerGas !== undefined &&
        (t.maxFeePerGas === undefined ||
          t.maxPriorityFeePerGas > t.maxFeePerGas))
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Invalid transaction fee combination',
      });
  });
export const bitcoinRequest = z.strictObject({
  format: z.enum(['raw', 'psbt']),
  data: z.string().min(1),
  network,
  policy: policySchema.optional(),
  limits: limitsSchema.optional(),
  prevouts: z
    .array(
      z.strictObject({
        txid: z.string().regex(/^[a-fA-F0-9]{64}$/),
        index: count.max(0xffffffff),
        valueSats: amount.max(2_100_000_000_000_000n),
        script: scriptHex.optional(),
      }),
    )
    .max(100000)
    .optional(),
});
export const intentSchema = z.discriminatedUnion('chain', [
  z.strictObject({
    chain: z.literal('bitcoin'),
    outputs: z.array(expectedOutput).max(10000),
    allowAdditionalOutputs: z.boolean().optional(),
  }),
  z.strictObject({
    chain: z.literal('ethereum'),
    chainId: count.min(1).optional(),
    recipient: address.optional(),
    valueWei: amount.optional(),
    data: hex.optional(),
    allowContractCreation: z.boolean().optional(),
    tokenSpender: address.optional(),
    approvalAmount: amount.optional(),
  }),
]);
export type Intent = z.infer<typeof intentSchema>;
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new TxWardKitError(
      'INVALID_INPUT',
      result.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
    );
  return result.data;
}
export function checkSize(data: string, maxBytes: number) {
  if (
    data.length > maxBytes * 2 ||
    new TextEncoder().encode(data).length > maxBytes * 2
  )
    throw new TxWardKitError('INPUT_LIMIT', 'Input exceeds byte limit');
}
const moneyKeys = new Set([
  'maxFee',
  'maxNativeAmount',
  'maxTotalSpend',
  'maxFeeSats',
  'maxFeeRateSatsPerVbyte',
  'intendedRecipientAmountSats',
  'maxExecutionGasCostWei',
  'maxValueWei',
  'value',
  'gas',
  'gasPrice',
  'maxFeePerGas',
  'maxPriorityFeePerGas',
  'valueSats',
  'valueWei',
  'approvalAmount',
]);
/** Decode canonical decimal monetary strings at a JSON boundary. */
export function parseJsonInput(text: string): unknown {
  if (
    text.length > 2_000_000 ||
    new TextEncoder().encode(text).length > 2_000_000
  )
    throw new TxWardKitError('INPUT_LIMIT', 'JSON exceeds byte limit');
  try {
    const objects: (Set<string> | undefined)[] = [];
    let previous = '';
    // JSON.parse discards duplicate keys before a reviver can inspect them.
    for (const match of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]:]/g)) {
      const token = match[0];
      if (token === '{') objects.push(new Set());
      else if (token === '[') objects.push(undefined);
      else if (token === '}' || token === ']') objects.pop();
      else if (token === ':' && previous.startsWith('"')) {
        const keys = objects.at(-1);
        const key: unknown = JSON.parse(previous);
        if (keys && typeof key === 'string') {
          if (keys.has(key))
            throw new TxWardKitError('INVALID_INPUT', 'Duplicate JSON key');
          keys.add(key);
        }
      }
      previous = token;
    }
    return JSON.parse(text, (key: string, value: unknown) => {
      if (['__proto__', 'prototype', 'constructor'].includes(key))
        throw new TxWardKitError('INVALID_INPUT', 'Forbidden JSON key');
      if (moneyKeys.has(key)) {
        if (typeof value !== 'string' || !/^(0|[1-9][0-9]{0,77})$/.test(value))
          throw new TxWardKitError(
            'INVALID_INPUT',
            'Monetary JSON values must be canonical decimal strings',
          );
        return BigInt(value);
      }
      return value;
    });
  } catch (error) {
    if (error instanceof TxWardKitError) throw error;
    throw new TxWardKitError('INVALID_INPUT', 'Invalid JSON');
  }
}
