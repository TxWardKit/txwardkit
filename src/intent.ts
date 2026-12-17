import { intentSchema, parse, type Intent } from './schemas';
import { finding, aggregate } from './reporting';
import type { Summary, Finding, Report } from './types';

export function compareIntent(
  transaction: Summary | Report,
  input: Intent,
): Finding[] {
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
    const remaining = [...tx.outputs];
    for (const expected of intent.outputs) {
      const index = remaining.findIndex(
        (o) =>
          o.valueSats === expected.valueSats &&
          (expected.script !== undefined
            ? o.script === expected.script.toLowerCase()
            : o.address === expected.address),
      );
      check(
        'expected-output',
        index >= 0,
        index >= 0 ? 'Expected output present' : 'Expected output missing',
        { expected },
      );
      if (index >= 0) remaining.splice(index, 1);
    }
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
  const intentFindings = compareIntent(report, intent);
  return {
    ...report,
    intentFindings,
    decision: aggregate([...report.policyFindings, ...intentFindings]),
  };
}
