import { Transaction, Psbt, address } from 'bitcoinjs-lib';
import { z } from 'zod';
import { bitcoinRequest, parse, checkSize, scriptHex } from './schemas';
import { TxWardKitError } from './errors';
import type { BitcoinSummary, Report } from './types';
import { makeReport } from './reporting';
import { evaluatePolicy } from './policies';
import { bitcoinNetwork } from './bitcoin-address';

export type BitcoinRequest = z.input<typeof bitcoinRequest>;
const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (text: string) =>
  Uint8Array.from(text.match(/../g) ?? [], (b) => Number.parseInt(b, 16));

export function classifyScript(script: string): string {
  if (/^76a914[0-9a-f]{40}88ac$/.test(script)) return 'p2pkh';
  if (/^a914[0-9a-f]{40}87$/.test(script)) return 'p2sh';
  if (/^0014[0-9a-f]{40}$/.test(script)) return 'p2wpkh';
  if (/^0020[0-9a-f]{64}$/.test(script)) return 'p2wsh';
  if (/^5120[0-9a-f]{64}$/.test(script)) return 'p2tr';
  if (script.startsWith('6a')) return 'op_return';
  return 'unknown';
}

function compactSize(
  bytes: Uint8Array,
  start: number,
): { value: number; next: number } {
  let offset = start;
  const tag = bytes[offset++];
  if (tag === undefined)
    throw new TxWardKitError('INVALID_TRANSACTION', 'Truncated PSBT');
  if (tag < 253) return { value: tag, next: offset };
  const size = tag === 253 ? 2 : tag === 254 ? 4 : 8;
  if (offset + size > bytes.length || size === 8)
    throw new TxWardKitError('INPUT_LIMIT', 'Invalid PSBT map length');
  let value = 0;
  for (let i = 0; i < size; i++) value += (bytes[offset++] ?? 0) * 2 ** (i * 8);
  if (value < (size === 2 ? 253 : 65536))
    throw new TxWardKitError('INVALID_TRANSACTION', 'Noncanonical PSBT length');
  return { value, next: offset };
}

// BIP174 global version key is 0xfb; BIP370 v2 must not reach the v0 parser.
function checkPsbtEncoding(bytes: Uint8Array, maxItems: number): number {
  if (toHex(bytes.slice(0, 5)) !== '70736274ff')
    throw new TxWardKitError('INVALID_TRANSACTION', 'Invalid PSBT magic');
  let offset = 5;
  const compact = () => {
    const result = compactSize(bytes, offset);
    offset = result.next;
    return result.value;
  };
  let maps = 0;
  let terminated = false;
  let inputCount = 0;
  while (offset < bytes.length) {
    const length = compact();
    if (length === 0) {
      terminated = true;
      maps++;
      if (maps > maxItems + 1)
        throw new TxWardKitError('INPUT_LIMIT', 'PSBT exceeds map limit');
      continue;
    }
    terminated = false;
    const keyEnd = offset + length;
    if (keyEnd > bytes.length)
      throw new TxWardKitError('INVALID_TRANSACTION', 'Truncated PSBT key');
    const keyType = compact();
    if (offset > keyEnd)
      throw new TxWardKitError(
        'INVALID_TRANSACTION',
        'Truncated PSBT key type',
      );
    offset = keyEnd;
    const valueLength = compact();
    if (offset + valueLength > bytes.length)
      throw new TxWardKitError('INVALID_TRANSACTION', 'Truncated PSBT map');
    if (maps === 0 && keyType === 0) {
      const unsigned = bytes.slice(offset, offset + valueLength);
      const transaction = Transaction.fromBuffer(unsigned);
      inputCount = transaction.ins.length;
      if (transaction.toHex() !== toHex(unsigned))
        throw new TxWardKitError(
          'INVALID_TRANSACTION',
          'Noncanonical PSBT unsigned transaction',
        );
    }
    if (maps > 0 && maps <= inputCount && keyType === 1) {
      const utxo = bytes.subarray(offset, offset + valueLength);
      const scriptLength = compactSize(utxo, 8);
      if (scriptLength.next + scriptLength.value !== utxo.length)
        throw new TxWardKitError(
          'INVALID_TRANSACTION',
          'Invalid witness UTXO script length',
        );
    }
    if (maps === 0 && keyType === 0xfb && length !== 1)
      throw new TxWardKitError(
        'INVALID_TRANSACTION',
        'Invalid PSBT version key',
      );
    if (
      maps === 0 &&
      keyType === 0xfb &&
      (valueLength !== 4 ||
        bytes.slice(offset, offset + 4).some((v) => v !== 0))
    )
      throw new TxWardKitError('UNSUPPORTED_TYPE', 'Unsupported PSBT version');
    offset += valueLength;
  }
  if (!terminated)
    throw new TxWardKitError(
      'INVALID_TRANSACTION',
      'Missing PSBT map terminator',
    );
  return maps;
}

function checkFinalWitness(bytes: Uint8Array, maxItems: number): void {
  const count = compactSize(bytes, 0);
  if (count.value > maxItems)
    throw new TxWardKitError('INPUT_LIMIT', 'Final witness exceeds item limit');
  let offset = count.next;
  for (let i = 0; i < count.value; i++) {
    const length = compactSize(bytes, offset);
    offset = length.next + length.value;
    if (offset > bytes.length)
      throw new TxWardKitError(
        'INVALID_TRANSACTION',
        'Truncated final witness',
      );
  }
  if (offset !== bytes.length)
    throw new TxWardKitError(
      'INVALID_TRANSACTION',
      'Unexpected final witness data',
    );
}

export function inspectBitcoin(input: BitcoinRequest): Report {
  const request = parse(bitcoinRequest, input);
  const maxBytes = request.limits?.maxBytes ?? 1_000_000;
  const maxItems = request.limits?.maxItems ?? 10_000;
  checkSize(request.data, maxBytes);
  const net = bitcoinNetwork(request.network);
  try {
    let psbt: Psbt | undefined;
    let tx: Transaction;
    if (request.format === 'psbt') {
      let bytes: Uint8Array;
      if (/^(?:[a-fA-F0-9]{2})+$/.test(request.data))
        bytes = fromHex(request.data);
      else {
        if (
          !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
            request.data,
          )
        )
          throw new TxWardKitError(
            'INVALID_TRANSACTION',
            'Invalid PSBT Base64',
          );
        bytes = Uint8Array.from(atob(request.data), (c) => c.charCodeAt(0));
      }
      if (bytes.length > maxBytes)
        throw new TxWardKitError('INPUT_LIMIT', 'Input exceeds byte limit');
      const maps = checkPsbtEncoding(bytes, maxItems);
      psbt = Psbt.fromBuffer(bytes, { network: net });
      tx = Transaction.fromBuffer(psbt.data.globalMap.unsignedTx.toBuffer());
      if (maps !== 1 + tx.ins.length + tx.outs.length)
        throw new TxWardKitError(
          'INVALID_TRANSACTION',
          'Unexpected PSBT maps or trailing data',
        );
    } else {
      parse(scriptHex.min(2), request.data);
      tx = Transaction.fromHex(request.data);
      if (tx.toHex() !== request.data.toLowerCase())
        throw new TxWardKitError(
          'INVALID_TRANSACTION',
          'Noncanonical Bitcoin transaction encoding',
        );
    }
    if (tx.ins.length === 0 || tx.outs.length === 0)
      throw new TxWardKitError(
        'INVALID_TRANSACTION',
        'Transaction requires inputs and outputs',
      );
    if (tx.ins.length + tx.outs.length > maxItems)
      throw new TxWardKitError('INPUT_LIMIT', 'Transaction exceeds item limit');
    const supplied = new Map<
      string,
      NonNullable<typeof request.prevouts>[number]
    >();
    for (const prevout of request.prevouts ?? []) {
      const key = `${prevout.txid.toLowerCase()}:${prevout.index}`;
      if (supplied.has(key))
        throw new TxWardKitError(
          'INCONSISTENT_UTXO',
          'Duplicate previous output metadata',
        );
      supplied.set(key, prevout);
    }
    const seen = new Set<string>();
    let duplicateInputs = false;
    const inputs = tx.ins.map((i, index) => {
      const txid = toHex(Uint8Array.from(i.hash).reverse());
      const key = `${txid}:${i.index}`;
      if (seen.has(key)) duplicateInputs = true;
      seen.add(key);
      const caller = supplied.get(key);
      const meta = psbt?.data.inputs[index];
      if (meta?.finalScriptWitness)
        checkFinalWitness(meta.finalScriptWitness, maxItems);
      let known = meta?.witnessUtxo;
      let provenance = known ? 'psbt-witness-utxo' : 'missing';
      if (meta?.nonWitnessUtxo) {
        const previous = Transaction.fromBuffer(meta.nonWitnessUtxo);
        if (previous.toHex() !== toHex(meta.nonWitnessUtxo))
          throw new TxWardKitError(
            'INCONSISTENT_UTXO',
            'Noncanonical previous transaction encoding',
          );
        const output = previous.outs[i.index];
        if (previous.getId() !== txid || !output)
          throw new TxWardKitError(
            'INCONSISTENT_UTXO',
            'Previous transaction reference mismatch',
          );
        if (
          known &&
          (known.value !== output.value ||
            toHex(known.script) !== toHex(output.script))
        )
          throw new TxWardKitError(
            'INCONSISTENT_UTXO',
            'Conflicting UTXO metadata',
          );
        known = output;
        provenance = 'psbt-non-witness-utxo-locally-checked';
      }
      if (
        caller &&
        known &&
        (caller.valueSats !== known.value ||
          (caller.script !== undefined &&
            caller.script.toLowerCase() !== toHex(known.script)))
      )
        throw new TxWardKitError(
          'INCONSISTENT_UTXO',
          'Caller and PSBT UTXO mismatch',
        );
      const value = known?.value ?? caller?.valueSats;
      if (value !== undefined && (value < 0n || value > 2_100_000_000_000_000n))
        throw new TxWardKitError(
          'INVALID_TRANSACTION',
          'Previous output outside Bitcoin supply range',
        );
      return {
        txid,
        index: i.index,
        sequence: i.sequence,
        ...(value === undefined ? {} : { valueSats: value }),
        provenance: caller && !known ? 'caller-supplied' : provenance,
      };
    });
    for (const key of supplied.keys())
      if (!seen.has(key))
        throw new TxWardKitError(
          'INCONSISTENT_UTXO',
          'Unreferenced previous output metadata',
        );
    const outputs = tx.outs.map((o) => {
      if (o.value < 0n || o.value > 2_100_000_000_000_000n)
        throw new TxWardKitError(
          'INVALID_TRANSACTION',
          'Output outside Bitcoin supply range',
        );
      const script = toHex(o.script);
      const scriptType = classifyScript(script);
      let destination: string | undefined;
      if (scriptType !== 'unknown' && scriptType !== 'op_return')
        destination = address.fromOutputScript(o.script, net);
      return {
        valueSats: o.value,
        script,
        scriptType,
        ...(destination === undefined ? {} : { address: destination }),
      };
    });
    const outputTotal = outputs.reduce((sum, o) => sum + o.valueSats, 0n);
    const inputTotal = inputs.reduce((sum, i) => sum + (i.valueSats ?? 0n), 0n);
    if (
      outputTotal > 2_100_000_000_000_000n ||
      inputTotal > 2_100_000_000_000_000n
    )
      throw new TxWardKitError(
        'INVALID_TRANSACTION',
        'Transaction amount exceeds Bitcoin supply',
      );
    const fee = inputs.every((i) => i.valueSats !== undefined)
      ? inputTotal - outputTotal
      : undefined;
    if (fee !== undefined && fee < 0n)
      throw new TxWardKitError('INCONSISTENT_UTXO', 'Negative derived fee');
    let finalTx: Transaction | undefined;
    if (
      psbt &&
      psbt.data.inputs.every(
        (i) =>
          i.finalScriptSig !== undefined || i.finalScriptWitness !== undefined,
      )
    )
      finalTx = psbt.extractTransaction(true);
    // Raw transactions with empty unlocking data may still be unsigned.
    if (
      !psbt &&
      tx.ins.every((i) => i.script.length > 0 || i.witness.length > 0)
    )
      finalTx = tx;
    const summary: BitcoinSummary = {
      chain: 'bitcoin',
      network: request.network,
      version: tx.version,
      locktime: tx.locktime,
      inputs,
      outputs,
      duplicateInputs,
      signalsRbf: inputs.some((i) => i.sequence < 0xfffffffe),
      outputTotal,
      unsignedVirtualSize: tx.virtualSize(),
      sizeKind: finalTx ? 'final' : 'unsigned',
      ...(finalTx && fee !== undefined
        ? {
            feeRate: {
              numeratorSats: fee,
              denominatorVbytes: finalTx.virtualSize(),
            },
          }
        : {}),
      ...(fee === undefined ? {} : { fee }),
      ...(finalTx
        ? { weight: finalTx.weight(), virtualSize: finalTx.virtualSize() }
        : {}),
    };
    const report = makeReport(
      summary,
      request.format,
      inputs.map((i) => i.provenance),
    );
    if (request.policy) return evaluatePolicy(report, request.policy);
    return report;
  } catch (error) {
    if (error instanceof TxWardKitError) throw error;
    throw new TxWardKitError(
      'INVALID_TRANSACTION',
      'Invalid Bitcoin transaction encoding',
    );
  }
}
