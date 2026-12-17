import { z } from 'zod';
import type { Finding, Report, Summary } from './types';
import { parse, amount, network, scriptHex, address, hex } from './schemas';
import { assertInspectionResult, sealReport } from './result';
import { TxWardKitError } from './errors';

const decisionOptionsSchema = z.strictObject({
  rejectUnknown: z.boolean().optional(),
});
const serializationOptionsSchema = z.strictObject({
  redact: z.boolean().optional(),
});

export function finding(
  ruleId: string,
  status: Finding['status'],
  message: string,
  evidence: Record<string, unknown> = {},
  provenance: string[] = ['static-inspection'],
): Finding {
  return {
    ruleId,
    status,
    severity:
      status === 'blocked'
        ? 'error'
        : status === 'unknown' || status === 'warning'
          ? 'warning'
          : 'info',
    required: true,
    message,
    evidence,
    provenance,
    assumptions: [],
    ...(status === 'unknown'
      ? {
          remediation:
            'Supply the missing information or reject this transaction.',
        }
      : {}),
  };
}
export function aggregate(
  findings: readonly Pick<Finding, 'required' | 'status'>[],
): Report['decision'] {
  if (findings.some((f) => f.required && f.status === 'blocked'))
    return 'blocked';
  if (findings.some((f) => f.required && f.status === 'unknown'))
    return 'unknown';
  if (
    findings.some(
      (f) =>
        f.status === 'warning' ||
        (!f.required && (f.status === 'blocked' || f.status === 'unknown')),
    )
  )
    return 'warning';
  if (findings.some((f) => f.status === 'passed')) return 'passed';
  return 'not_assessed';
}
export function applicationDecision(
  report: Report,
  options: { rejectUnknown?: boolean } = {},
): 'accept' | 'reject' | 'not_assessed' {
  validateReport(report);
  const decisionOptions = parse(decisionOptionsSchema, options);
  const decision = aggregate([
    ...report.policyFindings,
    ...report.intentFindings,
  ]);
  if (
    decision === 'blocked' ||
    (decision === 'unknown' && decisionOptions.rejectUnknown !== false)
  )
    return 'reject';
  return decision === 'not_assessed' ? 'not_assessed' : 'accept';
}
export function makeReport(
  summary: Summary,
  inputFormat: string,
  provenance: string[],
): Report {
  const missingInformation = summary.fee === undefined ? ['fee'] : [];
  if (summary.chain === 'bitcoin' && summary.virtualSize === undefined)
    missingInformation.push('finalSize');
  if (summary.chain === 'ethereum' && summary.chainId === undefined)
    missingInformation.push('chainId');
  if (summary.chain === 'ethereum' && summary.feeContext === 'unknown')
    missingInformation.push('totalFeeContext');
  const warnings: Finding[] = [];
  if (summary.chain === 'bitcoin' && summary.duplicateInputs)
    warnings.push(
      finding(
        'bitcoin.duplicate-inputs',
        'blocked',
        'Transaction contains duplicate inputs',
      ),
    );
  if (summary.chain === 'ethereum' && summary.tokenCall)
    warnings.push({
      ...finding(
        'ethereum.selector-semantics',
        'warning',
        'Recognized calldata does not prove contract behavior',
      ),
      required: false,
    });
  return sealReport({
    schemaVersion: '1',
    chain: summary.chain,
    inputFormat,
    summary,
    fee: {
      status: summary.fee === undefined ? 'unknown' : 'known',
      ...(summary.fee === undefined ? {} : { value: summary.fee }),
      unit: summary.chain === 'bitcoin' ? 'satoshis' : 'wei',
      kind: summary.chain === 'bitcoin' ? 'exact' : 'maximum-execution-gas',
      provenance,
    },
    policyFindings: warnings,
    intentFindings: [],
    decision: aggregate(warnings),
    missingInformation,
    assumptions:
      summary.chain === 'bitcoin'
        ? [
            'Network context and previous-output metadata are supplied by the caller.',
          ]
        : [
            'Execution-gas cost is an upper bound using supplied fields; actual fees are unknown.',
            'Ethereum L1 execution-gas accounting only.',
          ],
    unsupportedFeatures:
      summary.chain === 'bitcoin'
        ? ['PSBT v2']
        : [
            'Blob fees',
            'EIP-7702 authorizations',
            'L2 fee components',
            'Execution simulation',
          ],
    limitations:
      summary.chain === 'bitcoin'
        ? [
            'No blockchain state or unspentness verification.',
            'RBF is sequence signaling only; relay and replacement policies vary.',
            'Unlocking data is not cryptographically verified.',
          ]
        : [
            'No execution simulation, token identity verification, or contract legitimacy checks.',
            'Only native value and maximum execution-gas cost enter total-spend checks.',
          ],
  });
}
const findingSchema = z.strictObject({
  ruleId: z.string().min(1),
  status: z.enum(['passed', 'warning', 'blocked', 'unknown', 'not_applicable']),
  severity: z.enum(['info', 'warning', 'error']),
  required: z.boolean(),
  message: z.string(),
  evidence: z.record(z.string(), z.unknown()),
  provenance: z.array(z.string()),
  assumptions: z.array(z.string()),
  remediation: z.string().optional(),
});
export function validateFinding(value: unknown): Finding {
  const { remediation, ...finding } = parse(findingSchema, value);
  return { ...finding, ...(remediation === undefined ? {} : { remediation }) };
}
const reportSchema = z
  .strictObject({
    schemaVersion: z.literal('1'),
    chain: z.enum(['bitcoin', 'ethereum']),
    inputFormat: z.string(),
    summary: z.discriminatedUnion('chain', [
      z.strictObject({
        chain: z.literal('bitcoin'),
        network,
        version: z.number().int(),
        locktime: z.number().int().nonnegative(),
        inputs: z.array(
          z.strictObject({
            txid: z.string().regex(/^[0-9a-f]{64}$/),
            index: z.number().int().nonnegative(),
            sequence: z.number().int().nonnegative(),
            valueSats: amount.optional(),
            provenance: z.string(),
          }),
        ),
        outputs: z.array(
          z.strictObject({
            valueSats: amount,
            script: scriptHex,
            scriptType: z.enum([
              'p2pkh',
              'p2sh',
              'p2wpkh',
              'p2wsh',
              'p2tr',
              'op_return',
              'unknown',
            ]),
            address: z.string().optional(),
          }),
        ),
        duplicateInputs: z.boolean(),
        signalsRbf: z.boolean(),
        outputTotal: amount,
        fee: amount.optional(),
        weight: z.number().int().positive().optional(),
        virtualSize: z.number().int().positive().optional(),
        unsignedVirtualSize: z.number().int().positive(),
        sizeKind: z.enum(['final', 'unsigned']),
        feeRate: z
          .strictObject({
            numeratorSats: amount,
            denominatorVbytes: z.number().int().positive(),
          })
          .optional(),
      }),
      z.strictObject({
        chain: z.literal('ethereum'),
        feeContext: z.enum(['ethereum-l1', 'unknown']),
        type: z.enum(['legacy', 'eip2930', 'eip1559']),
        chainId: z.number().int().positive().optional(),
        recipient: address.optional(),
        value: amount,
        nonce: z.number().int().nonnegative().optional(),
        gas: amount.optional(),
        gasPrice: amount.optional(),
        maxFeePerGas: amount.optional(),
        maxPriorityFeePerGas: amount.optional(),
        fee: amount.optional(),
        data: hex,
        selector: hex.optional(),
        contractCreation: z.boolean(),
        calldataKnown: z.boolean(),
        tokenCall: z
          .strictObject({
            method: z.enum(['transfer', 'approve', 'transferFrom']),
            recipient: address.optional(),
            spender: address.optional(),
            from: address.optional(),
            amount,
            unlimitedApproval: z.boolean(),
          })
          .optional(),
        abiCall: z
          .strictObject({
            functionName: z.string(),
            args: z.array(z.unknown()).readonly().optional(),
          })
          .optional(),
      }),
    ]),
    fee: z.strictObject({
      status: z.enum(['known', 'unknown']),
      value: z.bigint().nonnegative().optional(),
      unit: z.enum(['satoshis', 'wei']),
      kind: z.enum(['exact', 'maximum-execution-gas']),
      provenance: z.array(z.string()),
    }),
    policyFindings: z.array(findingSchema),
    intentFindings: z.array(findingSchema),
    decision: z.enum([
      'passed',
      'warning',
      'blocked',
      'unknown',
      'not_assessed',
    ]),
    missingInformation: z.array(z.string()),
    assumptions: z.array(z.string()),
    unsupportedFeatures: z.array(z.string()),
    limitations: z.array(z.string()),
  })
  .refine(
    (r) =>
      r.chain === r.summary.chain &&
      r.fee.value === r.summary.fee &&
      r.fee.status === (r.fee.value === undefined ? 'unknown' : 'known') &&
      r.fee.unit === (r.chain === 'bitcoin' ? 'satoshis' : 'wei') &&
      r.decision === aggregate([...r.policyFindings, ...r.intentFindings]),
    'Inconsistent report',
  );
/** Stable JSON with decimal bigint values. Redaction removes evidence and transaction metadata. */
export function validateReport(report: Report): void {
  parse(reportSchema, report);
  assertInspectionResult(report);
}

export function serializeReport(
  report: Report,
  options: { redact?: boolean } = {},
): string {
  validateReport(report);
  const { redact } = parse(serializationOptionsSchema, options);
  const value = redact
    ? {
        schemaVersion: report.schemaVersion,
        chain: report.chain,
        decision: report.decision,
        policyFindings: report.policyFindings.map(
          ({ ruleId, status, severity, message }) => ({
            ruleId,
            status,
            severity,
            message,
          }),
        ),
        intentFindings: report.intentFindings.map(
          ({ ruleId, status, severity, message }) => ({
            ruleId,
            status,
            severity,
            message,
          }),
        ),
        limitations: report.limitations,
      }
    : report;
  try {
    return JSON.stringify(
      value,
      (_key, v: unknown) => {
        if (typeof v === 'bigint') return v.toString();
        if (typeof v === 'object' && v !== null && !Array.isArray(v))
          return Object.fromEntries(
            Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
          );
        return v;
      },
      2,
    );
  } catch {
    throw new TxWardKitError(
      'INVALID_INPUT',
      'Report metadata is not JSON-compatible',
    );
  }
}
export function formatReport(
  report: Report,
  format: 'text' | 'markdown' = 'text',
): string {
  validateReport(report);
  parse(z.enum(['text', 'markdown']), format);
  const lines = [
    `TxWardKit: ${report.chain} — ${report.decision}`,
    `Fee (${report.fee.kind}): ${report.fee.value?.toString() ?? 'unknown'} ${report.fee.unit}`,
    ...[...report.policyFindings, ...report.intentFindings].map(
      (f) => `${f.status}: ${f.ruleId}: ${f.message}`,
    ),
    ...report.missingInformation.map((v) => `Missing: ${v}`),
    ...report.limitations,
  ];
  return lines
    .map((line, i) =>
      format === 'markdown'
        ? `${i === 0 ? '## ' : '- '}${line.replace(/[<>]/g, '')}`
        : line,
    )
    .join('\n');
}
