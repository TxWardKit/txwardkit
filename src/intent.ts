import { intentSchema, parse, type Intent } from './schemas';
import { finding, aggregate, validateReport } from './reporting';
import type { Summary, Finding, Report } from './types';
import { assertInspectionResult, sealReport } from './result';
import { scriptForAddress } from './bitcoin-address';

export function compareIntent(
  transaction: Summary | Report,
  input: Intent,
): Finding[] {
  assertInspectionResult(transaction);
  const intent = parse(intentSchema, input);
  const tx = 'summary' in transaction ? transaction.summary : transaction;
  if (intent.chain !== tx.chain)
    return [finding('intent.chain', 'blocked', 'Transaction chain mismatch')];
  const findings: Finding[] = [];
  const check = (
    id: string,
    ok: boolean,
    message: string,
    evidence: Record<string, unknown> = {},
  ) =>
    findings.push(
      finding(`intent.${id}`, ok ? 'passed' : 'blocked', message, evidence, [
        'caller-intent',
        'decoded-transaction',
      ]),
    );
  if (intent.chain === 'bitcoin' && tx.chain === 'bitcoin') {
    const available = new Map<string, number[]>();
    const consumed = new Set<number>();
    tx.outputs.forEach((output, index) => {
      const key = `${output.script}:${output.valueSats}`;
      const indexes = available.get(key) ?? [];
      indexes.push(index);
      available.set(key, indexes);
    });
    for (const expected of intent.outputs) {
      const script =
        expected.script?.toLowerCase() ??
        scriptForAddress(expected.address ?? '', tx.network);
      const index = available.get(`${script}:${expected.valueSats}`)?.pop();
      check(
        'expected-output',
        index !== undefined,
        index !== undefined
          ? 'Expected output present'
          : 'Expected output missing',
        { expected },
      );
      if (index !== undefined) consumed.add(index);
    }
    const remaining = tx.outputs.filter((_, index) => !consumed.has(index));
    if (!intent.allowAdditionalOutputs)
      check(
        'unexpected-outputs',
        remaining.length === 0,
        remaining.length === 0
          ? 'No unexpected outputs'
          : 'Unexpected outputs present',
        { outputs: remaining },
      );
  }
  if (intent.chain === 'ethereum' && tx.chain === 'ethereum') {
    if (intent.chainId !== undefined)
      findings.push(
        finding(
          'intent.chain-id',
          tx.chainId === undefined
            ? 'unknown'
            : tx.chainId === intent.chainId
              ? 'passed'
              : 'blocked',
          tx.chainId === intent.chainId
            ? 'Chain ID matches'
            : 'Chain ID mismatch or missing',
          { expected: intent.chainId, actual: tx.chainId },
        ),
      );
    if (intent.recipient !== undefined)
      check(
        'recipient',
        tx.recipient?.toLowerCase() === intent.recipient.toLowerCase(),
        'Recipient comparison',
        { expected: intent.recipient, actual: tx.recipient },
      );
    if (intent.valueWei !== undefined)
      check(
        'native-value',
        tx.value === intent.valueWei,
        'Native value comparison',
        { expected: intent.valueWei, actual: tx.value },
      );
    check(
      'calldata',
      tx.data.toLowerCase() === (intent.data ?? '0x').toLowerCase(),
      'Calldata comparison',
    );
    check(
      'contract-creation',
      !tx.contractCreation || intent.allowContractCreation === true,
      'Contract creation authorization',
    );
    if (intent.tokenSpender !== undefined)
      check(
        'token-spender',
        tx.tokenCall?.spender?.toLowerCase() ===
          intent.tokenSpender.toLowerCase(),
        'Token spender comparison',
      );
    if (intent.approvalAmount !== undefined)
      check(
        'approval-amount',
        tx.tokenCall?.method === 'approve' &&
          tx.tokenCall.amount === intent.approvalAmount,
        'Token approval comparison',
      );
    else
      check(
        'unexpected-approval',
        tx.tokenCall?.method !== 'approve',
        'Token approval requires explicit intent',
      );
  }
  return findings;
}
export function withIntent(report: Report, intent: Intent): Report {
  validateReport(report);
  const intentFindings = compareIntent(report, intent);
  return sealReport({
    ...report,
    intentFindings,
    decision: aggregate([...report.policyFindings, ...intentFindings]),
  });
}
