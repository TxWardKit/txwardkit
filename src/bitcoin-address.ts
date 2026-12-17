import { address, networks } from 'bitcoinjs-lib';
import { TxWardKitError } from './errors';
import type { BitcoinSummary } from './types';

export function bitcoinNetwork(network: BitcoinSummary['network']) {
  return network === 'mainnet'
    ? networks.bitcoin
    : network === 'testnet'
      ? networks.testnet
      : networks.regtest;
}

export function scriptForAddress(
  destination: string,
  network: BitcoinSummary['network'],
): string {
  try {
    return Array.from(
      address.toOutputScript(destination, bitcoinNetwork(network)),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('');
  } catch {
    throw new TxWardKitError(
      'INVALID_INPUT',
      'Invalid Bitcoin address for network',
    );
  }
}
