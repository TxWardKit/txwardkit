import { z } from 'zod';
import {
  parseTransaction,
  decodeFunctionData,
  encodeFunctionData,
  erc20Abi,
  type Abi,
  type Hex,
} from 'viem';
import {
  ethereumTransaction,
  policySchema,
  limitsSchema,
  hex,
  parse,
  checkSize,
} from './schemas';
import { TxWardKitError } from './errors';
import type { EthereumSummary, Report } from './types';
import { makeReport } from './reporting';
import { evaluatePolicy } from './policies';

const requestSchema = z.strictObject({
  transaction: z.union([hex, ethereumTransaction]),
  policy: policySchema.optional(),
  limits: limitsSchema.optional(),
  feeContext: z.literal('ethereum-l1').optional(),
  abi: z
    .custom<Abi>(
      (v) =>
        Array.isArray(v) &&
        v.length <= 1000 &&
        v.every(
          (i: unknown) => typeof i === 'object' && i !== null && 'type' in i,
        ),
    )
    .optional(),
});
export type EthereumRequest = z.input<typeof requestSchema>;
export function inspectEthereum(input: EthereumRequest): Report {
  const request = parse(requestSchema, input);
  const maxBytes = request.limits?.maxBytes ?? 1_000_000;
  let tx: z.infer<typeof ethereumTransaction>;
  try {
    if (typeof request.transaction === 'string') {
      checkSize(request.transaction, maxBytes);
      const prefix = Number.parseInt(request.transaction.slice(2, 4), 16);
      if (prefix < 0xc0 && prefix !== 1 && prefix !== 2)
        throw new TxWardKitError(
          'UNSUPPORTED_TYPE',
          'Unsupported Ethereum transaction type',
        );
      const parsed = parseTransaction(request.transaction as Hex);
      if (
        parsed.type !== 'legacy' &&
        parsed.type !== 'eip2930' &&
        parsed.type !== 'eip1559'
      )
        throw new TxWardKitError(
          'UNSUPPORTED_TYPE',
          'Unsupported Ethereum transaction type',
        );
      const { r: _r, s: _s, v: _v, yParity: _yParity, ...fields } = parsed;
      void _r;
      void _s;
      void _v;
      void _yParity;
      tx = parse(
        ethereumTransaction,
        Object.fromEntries(
          Object.entries(fields).filter(([, v]) => v !== undefined),
        ),
      );
    } else tx = request.transaction;
    checkSize(tx.data ?? '0x', maxBytes);
    const itemCount =
      tx.accessList?.reduce((n, i) => n + 1 + i.storageKeys.length, 0) ?? 0;
    if (itemCount > (request.limits?.maxItems ?? 10000))
      throw new TxWardKitError('INPUT_LIMIT', 'Access list exceeds item limit');
    const price = tx.maxFeePerGas ?? tx.gasPrice;
    const fee =
      tx.gas !== undefined && price !== undefined ? tx.gas * price : undefined;
    if (fee !== undefined && fee > (1n << 256n) - 1n)
      throw new TxWardKitError(
        'INVALID_INPUT',
        'Execution-gas cost overflows uint256',
      );
    const data = tx.data ?? '0x';
    const summary: EthereumSummary = {
      chain: 'ethereum',
      feeContext:
        request.feeContext ?? (tx.chainId === 1 ? 'ethereum-l1' : 'unknown'),
      type:
        tx.type ??
        (tx.maxFeePerGas !== undefined || tx.maxPriorityFeePerGas !== undefined
          ? 'eip1559'
          : tx.accessList
            ? 'eip2930'
            : 'legacy'),
      value: tx.value ?? 0n,
      data,
      contractCreation: tx.to === undefined,
      calldataKnown: data === '0x',
      ...(tx.to === undefined ? {} : { recipient: tx.to }),
      ...(tx.chainId === undefined ? {} : { chainId: tx.chainId }),
      ...(tx.nonce === undefined ? {} : { nonce: tx.nonce }),
      ...(tx.gas === undefined ? {} : { gas: tx.gas }),
      ...(tx.gasPrice === undefined ? {} : { gasPrice: tx.gasPrice }),
      ...(tx.maxFeePerGas === undefined
        ? {}
        : { maxFeePerGas: tx.maxFeePerGas }),
      ...(tx.maxPriorityFeePerGas === undefined
        ? {}
        : { maxPriorityFeePerGas: tx.maxPriorityFeePerGas }),
      ...(fee === undefined ? {} : { fee }),
      ...(data.length < 10
        ? {}
        : { selector: data.slice(0, 10).toLowerCase() }),
    };
    if (data !== '0x' && !summary.contractCreation) {
      try {
        const decoded = decodeFunctionData({
          abi: erc20Abi,
          data: data as Hex,
        });
        const args = decoded.args;
        if (
          decoded.functionName === 'transfer' &&
          args &&
          typeof args[0] === 'string' &&
          typeof args[1] === 'bigint' &&
          data.toLowerCase() ===
            encodeFunctionData({
              abi: erc20Abi,
              functionName: 'transfer',
              args: [args[0], args[1]],
            }).toLowerCase()
        )
          summary.tokenCall = {
            method: 'transfer',
            recipient: args[0],
            amount: args[1],
            unlimitedApproval: false,
          };
        if (
          decoded.functionName === 'approve' &&
          args &&
          typeof args[0] === 'string' &&
          typeof args[1] === 'bigint' &&
          data.toLowerCase() ===
            encodeFunctionData({
              abi: erc20Abi,
              functionName: 'approve',
              args: [args[0], args[1]],
            }).toLowerCase()
        )
          summary.tokenCall = {
            method: 'approve',
            spender: args[0],
            amount: args[1],
            unlimitedApproval: args[1] === (1n << 256n) - 1n,
          };
        if (
          decoded.functionName === 'transferFrom' &&
          args &&
          typeof args[0] === 'string' &&
          typeof args[1] === 'string' &&
          typeof args[2] === 'bigint' &&
          data.toLowerCase() ===
            encodeFunctionData({
              abi: erc20Abi,
              functionName: 'transferFrom',
              args: [args[0], args[1], args[2]],
            }).toLowerCase()
        )
          summary.tokenCall = {
            method: 'transferFrom',
            from: args[0],
            recipient: args[1],
            amount: args[2],
            unlimitedApproval: false,
          };
        summary.calldataKnown = summary.tokenCall !== undefined;
      } catch {
        /* Unrecognized or malformed calldata remains unknown. */
      }
      if (request.abi) {
        try {
          const decoded = decodeFunctionData({
            abi: request.abi,
            data: data as Hex,
          });
          const canonical = encodeFunctionData({
            abi: request.abi,
            functionName: decoded.functionName,
            ...(decoded.args ? { args: decoded.args } : {}),
          });
          if (canonical.toLowerCase() !== data.toLowerCase())
            throw new TxWardKitError(
              'INVALID_INPUT',
              'Noncanonical ABI calldata',
            );
          summary.abiCall = {
            functionName: decoded.functionName,
            ...(decoded.args ? { args: decoded.args } : {}),
          };
          summary.calldataKnown = true;
        } catch {
          /* A trusted ABI need not contain this selector. */
        }
      }
    }
    const report = makeReport(
      summary,
      typeof request.transaction === 'string' ? 'serialized' : 'structured',
      ['caller-supplied-gas-and-fee-fields'],
    );
    if (request.policy) return evaluatePolicy(report, request.policy);
    return report;
  } catch (error) {
    if (error instanceof TxWardKitError) throw error;
    throw new TxWardKitError(
      'INVALID_TRANSACTION',
      'Invalid Ethereum transaction encoding',
    );
  }
}
