import { Transaction, Psbt } from 'bitcoinjs-lib';
export const recipient = '0x1111111111111111111111111111111111111111' as const;
export const other = '0x2222222222222222222222222222222222222222' as const;
export const script = '0014' + '11'.repeat(20);
export function bitcoin(
  options: {
    signed?: boolean;
    duplicate?: boolean;
    output?: bigint;
    input?: bigint;
    extra?: boolean;
  } = {},
) {
  const previous = new Transaction();
  previous.addInput(new Uint8Array(32), 0xffffffff);
  previous.addOutput(Buffer.from(script, 'hex'), options.input ?? 10000n);
  const tx = new Transaction();
  tx.addInput(
    previous.getHash(),
    0,
    0xfffffffd,
    options.signed ? Uint8Array.of(1, 1) : undefined,
  );
  if (options.duplicate) tx.addInput(previous.getHash(), 0);
  tx.addOutput(Buffer.from(script, 'hex'), options.output ?? 9000n);
  if (options.extra) tx.addOutput(Buffer.from(script, 'hex'), 1n);
  const psbt = new Psbt();
  psbt.addInput({
    hash: previous.getId(),
    index: 0,
    nonWitnessUtxo: previous.toBuffer(),
    witnessUtxo: {
      script: Buffer.from(script, 'hex'),
      value: options.input ?? 10000n,
    },
  });
  psbt.addOutput({
    script: Buffer.from(script, 'hex'),
    value: options.output ?? 9000n,
  });
  return {
    tx,
    psbt,
    previous,
    prevouts: [
      { txid: previous.getId(), index: 0, valueSats: options.input ?? 10000n },
    ],
  };
}
export const eth = {
  to: recipient,
  value: 1000000n,
  chainId: 1,
  gas: 21000n,
  gasPrice: 10n,
};
