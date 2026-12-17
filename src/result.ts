import { TxWardKitError } from './errors';
import type { Report, Summary } from './types';

// Private fields distinguish live SDK results from copied or deserialized data.
const resultKey = Symbol('TxWardKit result construction');
class InspectionResult {
  readonly #origin = true;
  constructor(key: symbol) {
    if (key !== resultKey)
      throw new TxWardKitError(
        'INVALID_INPUT',
        'Inspection results cannot be constructed directly',
      );
  }
  static contains(value: object): boolean {
    return #origin in value;
  }
}

function freeze(value: object, seen = new WeakSet<object>()): void {
  if (seen.has(value)) return;
  seen.add(value);
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null) freeze(child, seen);
  }
  Object.freeze(value);
}

export function sealReport(report: Report): Report {
  try {
    const copy = structuredClone(report);
    copy.summary = Object.assign(new InspectionResult(resultKey), copy.summary);
    const result = Object.assign(new InspectionResult(resultKey), copy);
    freeze(result);
    return result;
  } catch {
    throw new TxWardKitError(
      'INVALID_INPUT',
      'Report contains unsupported metadata',
    );
  }
}

export function assertInspectionResult(value: Report | Summary): void {
  if (
    typeof value !== 'object' ||
    value === null ||
    !InspectionResult.contains(value) ||
    !Object.isFrozen(value)
  ) {
    throw new TxWardKitError(
      'INVALID_INPUT',
      'Use an unmodified SDK inspection result',
    );
  }
}
