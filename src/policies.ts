import { policySchema, parse, address, type Policy } from './schemas';
import { scriptForAddress } from './bitcoin-address';
import type { CustomRule, Report } from './types';
import {
  finding,
  aggregate,
  validateFinding,
  validateReport,
} from './reporting';
import { sealReport } from './result';
import { compareIntent } from './intent';
import { TxWardKitError } from './errors';

export function definePolicy(policy: Policy): Policy {
  return parse(policySchema, policy);
}
/** Monetary limits use satoshis for Bitcoin and wei for Ethereum. */
export function evaluatePolicy(
  report: Report,
  input: Policy,
  customRules: readonly CustomRule[] = [],
): Report {
  validateReport(report);
  if (
    !Array.isArray(customRules) ||
    customRules.length > 10000 ||
    customRules.some((rule) => typeof rule !== 'function')
  ) {
    throw new TxWardKitError(
      'INVALID_INPUT',
      'Custom rules must be an array of functions with at most 10000 entries',
    );
  }
  const policy = definePolicy(input);
  const tx = report.summary;
  const findings = report.policyFindings.filter(
    (f) =>
      f.ruleId === 'bitcoin.duplicate-inputs' ||
      f.ruleId === 'ethereum.selector-semantics',
  );
  const check = (
    id: string,
    ok: boolean | undefined,
    message: string,
    evidence: Record<string, unknown> = {},
  ) =>
    findings.push(
      finding(
        id,
        ok === undefined ? 'unknown' : ok ? 'passed' : 'blocked',
        message,
        evidence,
        report.fee.provenance,
      ),
    );
  const limit = (
    id: string,
    value: bigint | undefined,
    max: bigint | undefined,
  ) => {
    if (max !== undefined)
      check(
        id,
        value === undefined ? undefined : value <= max,
        value === undefined
          ? 'Required monetary information is missing'
          : value <= max
            ? 'Amount is within policy limit'
            : 'Amount exceeds policy limit',
        { value, max },
      );
  };
  const native =
    tx.chain === 'bitcoin' ? policy.intendedRecipientAmountSats : tx.value;
  limit('common.max-fee', tx.fee, policy.maxFee);
  limit('common.max-native-amount', native, policy.maxNativeAmount);
  const total =
    tx.chain === 'bitcoin'
      ? tx.fee === undefined
        ? undefined
        : tx.outputTotal + tx.fee
      : tx.fee === undefined || tx.feeContext === 'unknown'
        ? undefined
        : tx.value + tx.fee;
  limit('common.max-total-spend', total, policy.maxTotalSpend);
  if (policy.maxFeeRatioBps !== undefined) {
    if (native === 0n)
      findings.push(
        finding(
          'common.max-fee-ratio',
          'not_applicable',
          'Fee ratio requires a positive native transfer amount',
        ),
      );
    else
      check(
        'common.max-fee-ratio',
        native === undefined || tx.fee === undefined
          ? undefined
          : tx.fee * 10000n <= native * BigInt(policy.maxFeeRatioBps),
        'Fee ratio comparison in basis points',
        {
          fee: tx.fee,
          intendedNativeAmount: native,
          maxBps: policy.maxFeeRatioBps,
        },
      );
  }
  const recipients =
    tx.chain === 'bitcoin'
      ? tx.outputs.map((o) => o.address)
      : [
          tx.recipient,
          ...(tx.tokenCall?.recipient ? [tx.tokenCall.recipient] : []),
        ];
  const canonical = (s: string) =>
    tx.chain === 'ethereum'
      ? parse(address, s).toLowerCase()
      : scriptForAddress(s, tx.network);
  for (const [id, list, allow] of [
    ['allowed-recipients', policy.allowedRecipients, true],
    ['blocked-recipients', policy.blockedRecipients, false],
  ] as const) {
    if (list !== undefined) {
      const configured = new Set(list.map(canonical));
      const known = recipients.filter((r): r is string => r !== undefined);
      const violation = known.some(
        (r) => configured.has(canonical(r)) !== allow,
      );
      check(
        `common.${id}`,
        violation
          ? false
          : recipients.some((r) => r === undefined)
            ? undefined
            : true,
        'Recipient policy comparison',
        { recipients },
      );
    }
  }
  for (const required of policy.requiredInformation ?? []) {
    const present =
      required === 'fee'
        ? tx.fee !== undefined
        : required === 'chainId'
          ? tx.chain === 'ethereum' && tx.chainId !== undefined
          : required === 'recipient'
            ? recipients.every((r) => r !== undefined)
            : tx.chain === 'bitcoin' && tx.virtualSize !== undefined;
    check(
      `common.required-${required}`,
      present ? true : undefined,
      present ? 'Required information present' : 'Required information missing',
    );
  }
  if (tx.chain === 'bitcoin') {
    limit('bitcoin.max-fee', tx.fee, policy.maxFeeSats);
    if (policy.maxFeeRateSatsPerVbyte !== undefined)
      check(
        'bitcoin.max-fee-rate',
        tx.fee === undefined || tx.virtualSize === undefined
          ? undefined
          : tx.fee <= policy.maxFeeRateSatsPerVbyte * BigInt(tx.virtualSize),
        'Fee rate comparison without rounding',
        {
          fee: tx.fee,
          virtualSize: tx.virtualSize,
          max: policy.maxFeeRateSatsPerVbyte,
        },
      );
    if (policy.expectedNetwork !== undefined)
      check(
        'bitcoin.network',
        tx.network === policy.expectedNetwork,
        'Network context comparison',
      );
    if (policy.rejectUnknownScripts)
      check(
        'bitcoin.known-scripts',
        tx.outputs.every((o) => o.scriptType !== 'unknown'),
        'Output script classification',
      );
    if (policy.rejectDuplicateInputs && !tx.duplicateInputs)
      check('bitcoin.duplicate-inputs', true, 'No duplicate inputs');
    if (policy.allowRbf === false)
      check('bitcoin.rbf', !tx.signalsRbf, 'Sequence-based RBF restriction');
    if (policy.expectedOutputs)
      findings.push(
        ...compareIntent(tx, {
          chain: 'bitcoin',
          outputs: policy.expectedOutputs,
          ...(policy.allowAdditionalOutputs === undefined
            ? {}
            : { allowAdditionalOutputs: policy.allowAdditionalOutputs }),
        }),
      );
    if (
      policy.allowedChainIds ||
      policy.maxValueWei !== undefined ||
      policy.maxExecutionGasCostWei !== undefined ||
      policy.allowedTokenSpenders ||
      policy.allowUnlimitedApprovals !== undefined ||
      policy.allowUnknownCalldata !== undefined ||
      policy.allowContractCreation !== undefined
    )
      throw new TxWardKitError(
        'INVALID_INPUT',
        'Ethereum policy used with Bitcoin',
      );
  } else {
    limit('ethereum.max-value', tx.value, policy.maxValueWei);
    limit(
      'ethereum.max-execution-gas-cost',
      tx.fee,
      policy.maxExecutionGasCostWei,
    );
    if (policy.allowedChainIds)
      check(
        'ethereum.chain-id',
        tx.chainId === undefined
          ? undefined
          : policy.allowedChainIds.includes(tx.chainId),
        'Allowed chain ID comparison',
      );
    if (policy.allowContractCreation === false)
      check(
        'ethereum.contract-creation',
        !tx.contractCreation,
        'Contract creation restriction',
      );
    if (policy.allowUnknownCalldata === false)
      check(
        'ethereum.known-calldata',
        tx.calldataKnown,
        'Calldata recognition restriction',
      );
    if (policy.allowedTokenSpenders) {
      if (tx.tokenCall?.method === 'approve')
        check(
          'ethereum.token-spender',
          policy.allowedTokenSpenders.some(
            (s) => s.toLowerCase() === tx.tokenCall?.spender?.toLowerCase(),
          ),
          'Token spender comparison',
        );
      else
        findings.push(
          finding(
            'ethereum.token-spender',
            tx.data === '0x' || tx.tokenCall ? 'not_applicable' : 'unknown',
            'No recognized approval to compare',
          ),
        );
    }
    if (policy.allowUnlimitedApprovals === false) {
      if (tx.data !== '0x' && !tx.tokenCall)
        findings.push(
          finding(
            'ethereum.unlimited-approval',
            'unknown',
            'Unrecognized calldata may include an approval',
          ),
        );
      else
        check(
          'ethereum.unlimited-approval',
          !tx.tokenCall?.unlimitedApproval,
          'Unlimited approval restriction',
        );
    }
    if (
      policy.expectedNetwork !== undefined ||
      policy.maxFeeSats !== undefined ||
      policy.maxFeeRateSatsPerVbyte !== undefined ||
      policy.intendedRecipientAmountSats !== undefined ||
      policy.expectedOutputs !== undefined ||
      policy.allowAdditionalOutputs !== undefined ||
      policy.rejectUnknownScripts !== undefined ||
      policy.rejectDuplicateInputs !== undefined ||
      policy.allowRbf !== undefined
    )
      throw new TxWardKitError(
        'INVALID_INPUT',
        'Bitcoin policy used with Ethereum',
      );
  }
  for (const rule of customRules) {
    try {
      findings.push(validateFinding(rule(structuredClone(tx))));
    } catch {
      throw new TxWardKitError(
        'CUSTOM_RULE_ERROR',
        'Custom policy failed or returned an invalid finding',
      );
    }
  }
  return sealReport({
    ...report,
    policyFindings: findings,
    decision: aggregate([...findings, ...report.intentFindings]),
  });
}
