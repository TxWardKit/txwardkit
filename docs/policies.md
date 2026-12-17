# Policy reference

Custom rules must be an array of functions with at most 10,000 entries. Container validation happens before rule execution; malformed containers raise `INVALID_INPUT`, while thrown rules or invalid findings raise `CUSTOM_RULE_ERROR`.

Policy configurations are strict. A typo is an error, not an ignored check. JSON policies can include `schemaVersion: '1'`; monetary values must be canonical decimal strings. The programmatic API uses bigint. Recipient lists match all decoded destinations; Bitcoin change must be authorized explicitly. Ethereum recipient policies include the contract destination and decoded transfer recipient.

Recipient entries must be valid addresses for the inspected chain and Bitcoin network. Bitcoin witness-address case differences are compared by the decoded script. Repeated required-information entries are bounded to four items. Recipient membership and Bitcoin output-intent matching use maps/sets rather than quadratic list searches.

| Configuration                                                              | Meaning                                                                                 |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `maxFee`                                                                   | Satoshis or maximum execution-gas wei, according to chain                               |
| `maxNativeAmount`                                                          | Bitcoin intended recipient amount or Ethereum native value                              |
| `maxTotalSpend`                                                            | All Bitcoin outputs plus fee; Ethereum native value plus maximum execution-gas cost     |
| `maxFeeRatioBps`                                                           | Maximum native fee ratio, exact cross-multiplication                                    |
| `allowedRecipients`, `blockedRecipients`                                   | Lists of decoded destinations; missing destinations produce unknown                     |
| `requiredInformation`                                                      | Array of `fee`, `chainId`, `recipient`, `finalSize`; unavailable fields produce unknown |
| `maxFeeSats`, `maxFeeRateSatsPerVbyte`                                     | Bitcoin absolute fee and integer sat/vbyte ceilings                                     |
| `intendedRecipientAmountSats`                                              | Caller-identified external transfer amount excluding change                             |
| `expectedNetwork`                                                          | Bitcoin caller network context                                                          |
| `expectedOutputs`, `allowAdditionalOutputs`                                | Exact Bitcoin output multiset and explicit additional-output permission                 |
| `rejectUnknownScripts`, `rejectDuplicateInputs`, `allowRbf`                | Bitcoin restrictions; duplicates always block structurally                              |
| `maxExecutionGasCostWei`, `maxValueWei`                                    | Ethereum native-unit ceilings                                                           |
| `allowedChainIds`, `allowedTokenSpenders`                                  | Ethereum chain and approval spender restrictions                                        |
| `allowUnlimitedApprovals`, `allowUnknownCalldata`, `allowContractCreation` | Set false to restrict these Ethereum behaviors                                          |

Bitcoin and Ethereum-specific configurations cannot be mixed with the other chain. Common monetary limits carry chain-local units. Ratios use 10,000 basis points per whole amount. Zero native transfers are not applicable; missing amounts or fees are unknown. A token approval or transfer amount is never compared with wei fees.

Aggregation precedence is required blocked, required unknown, warning, passed, then not assessed. Optional blocked/unknown findings become visible warnings. Not-applicable findings do not count as passes. Empty policies do not constitute an assessment.

Custom rules are synchronous functions passed as the third argument to `evaluatePolicy`. They receive a cloned summary and return a complete `Finding`. For example, a rule can return `{ ruleId: 'app.review', status: 'warning', severity: 'warning', required: false, message: 'Manual review requested', evidence: {}, provenance: ['application'], assumptions: [] }`. Returned findings undergo runtime validation. Throws, promises and malformed findings raise `CUSTOM_RULE_ERROR`. Rules are trusted application code, not sandboxed extensions. No string expression evaluation is supported.
