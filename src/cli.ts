#!/usr/bin/env node
import { readFileSync, readSync, statSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  inspectBitcoin,
  inspectEthereum,
  parseJsonInput,
  policySchema,
  serializeReport,
  formatReport,
  TxGuardError,
} from './index';
import { ethereumTransaction, parse } from './schemas';

function read(path: string): string {
  if (path !== '-' && statSync(path).size > 2_000_000)
    throw new TxGuardError('INPUT_LIMIT', 'File exceeds byte limit');
  if (path !== '-') return readFileSync(path, 'utf8').trim();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const buffer = new Uint8Array(65536);
  for (;;) {
    const length = readSync(0, buffer, 0, buffer.length, null);
    if (length === 0) break;
    size += length;
    if (size > 2_000_000)
      throw new TxGuardError('INPUT_LIMIT', 'Stdin exceeds byte limit');
    chunks.push(buffer.slice(0, length));
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      version: { type: 'boolean' },
      file: { type: 'string' },
      'psbt-file': { type: 'string' },
      'hex-file': { type: 'string' },
      network: { type: 'string' },
      policy: { type: 'string' },
      format: { type: 'string', default: 'text' },
    },
  });
  if (values.help)
    console.log(
      'TxGuard — Inspect before you sign.\nUsage: txguard inspect bitcoin --hex-file FILE|--psbt-file FILE --network mainnet|testnet|regtest\n       txguard inspect ethereum --file FILE [--policy FILE] [--format json|text|markdown]\nUse - as FILE for stdin. Monetary JSON fields use decimal strings.\nExit: 0 passing/warnings; 1 blocked; 2 unknown/not assessed; 3 invalid input.',
    );
  else if (values.version) console.log('0.1.0');
  else {
    if (
      positionals.length !== 2 ||
      positionals[0] !== 'inspect' ||
      !['bitcoin', 'ethereum'].includes(positionals[1] ?? '')
    )
      throw new TxGuardError(
        'INVALID_INPUT',
        'Expected inspect bitcoin or inspect ethereum',
      );
    if (!['json', 'text', 'markdown'].includes(values.format ?? ''))
      throw new TxGuardError('INVALID_INPUT', 'Unsupported output format');
    const policy = values.policy
      ? parse(policySchema, parseJsonInput(read(values.policy)))
      : undefined;
    let report;
    if (positionals[1] === 'bitcoin') {
      if (
        values.file ||
        Boolean(values['hex-file']) === Boolean(values['psbt-file'])
      )
        throw new TxGuardError(
          'INVALID_INPUT',
          'Specify one Bitcoin input file',
        );
      const network = values.network;
      if (
        network !== 'mainnet' &&
        network !== 'testnet' &&
        network !== 'regtest'
      )
        throw new TxGuardError(
          'INVALID_INPUT',
          'Explicit Bitcoin network required',
        );
      report = inspectBitcoin({
        format: values['psbt-file'] ? 'psbt' : 'raw',
        data: read(values['psbt-file'] ?? values['hex-file'] ?? ''),
        network,
        ...(policy ? { policy } : {}),
      });
    } else {
      if (
        !values.file ||
        values['hex-file'] ||
        values['psbt-file'] ||
        values.network
      )
        throw new TxGuardError(
          'INVALID_INPUT',
          'Specify an Ethereum input file',
        );
      const value = parseJsonInput(read(values.file));
      const transaction =
        typeof value === 'string' ? value : parse(ethereumTransaction, value);
      report = inspectEthereum({ transaction, ...(policy ? { policy } : {}) });
    }
    console.log(
      values.format === 'json'
        ? serializeReport(report)
        : formatReport(
            report,
            values.format === 'markdown' ? 'markdown' : 'text',
          ),
    );
    process.exitCode =
      report.decision === 'blocked'
        ? 1
        : report.decision === 'unknown' || report.decision === 'not_assessed'
          ? 2
          : 0;
  }
} catch (error) {
  console.error(
    error instanceof TxGuardError
      ? `${error.code}: ${error.message}`
      : 'INVALID_INPUT: Unable to read input or parse command',
  );
  process.exitCode = 3;
}
