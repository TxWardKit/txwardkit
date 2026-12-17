export type ErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_TRANSACTION'
  | 'UNSUPPORTED_TYPE'
  | 'INCONSISTENT_UTXO'
  | 'INPUT_LIMIT'
  | 'CUSTOM_RULE_ERROR';
export class TxWardKitError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'TxWardKitError';
  }
}
