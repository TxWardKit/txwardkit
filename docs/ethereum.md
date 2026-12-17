# Ethereum inspection

`transaction` accepts a strict structured request or serialized hexadecimal transaction. Supported types: legacy, EIP-2930 and EIP-1559. Unsupported transaction envelopes are rejected; blob fees and authorization lists are not silently discarded. Additional structured keys, including unsupported cost fields, are rejected.

Structured fields: `type`, `chainId`, `to`, `value`, `nonce`, `gas`, `gasPrice`, `maxFeePerGas`, `maxPriorityFeePerGas`, `data`, `accessList`. Addresses are validated with viem, including checksum validation for mixed case. Amounts are nonnegative bigint uint256; nonce and chain ID must be safe integers. Omitted native value means zero; omitted data means `0x`; omitted recipient denotes contract creation. Missing fee information remains unknown.

Gas-price fields cannot be combined with EIP-1559 fee fields. Priority fee requires a maximum fee and cannot exceed it. Execution-gas multiplication must fit uint256. A legacy transaction cannot include an access list. The SDK does not estimate intrinsic gas or check balances, base fees, nonce state, or signatures.

ERC-20 transfer, approval and transferFrom decoding reports token base units only. Recognized calls must round-trip through canonical ABI encoding, including zero address padding and exact argument length. Trusted ABI decoding follows the same rule. The all-ones uint256 approval amount is flagged as unlimited; other large approvals may still warrant application restrictions. A selector is not proof of code behavior. A trusted optional `abi` enables additional decoding but does not execute code or validate deployed contracts.

`maxTotalSpend` covers native value plus maximum execution-gas cost. It does not include token spending. Chain ID 1 provides mainnet L1 context. Other chain IDs require the explicit request option `feeContext: 'ethereum-l1'` for this policy; otherwise the result is unknown. Never assert this option for an L2. Chain IDs are caller metadata: TxWardKit cannot calculate extra L2 fees. The assumption and limitation remain visible in every Ethereum report.

References: [EIP-1559](https://eips.ethereum.org/EIPS/eip-1559), [EIP-2930](https://eips.ethereum.org/EIPS/eip-2930), [ERC-20](https://eips.ethereum.org/EIPS/eip-20).
