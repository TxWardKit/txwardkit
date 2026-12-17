# TxWardKit 0.1.0 initial GitHub publication review

Scope: rebrand the existing project, preserve its history and implementation, validate the new identity, and push to the already existing [TxWardKit/txwardkit](https://github.com/TxWardKit/txwardkit) repository. npm publication and all other external changes are excluded.

## Identity and preservation

- Brand: TxWardKit; package and CLI: `txwardkit`; version: 0.1.0.
- Repository organization: TxWardKit; maintainer: dansonofbass.
- Public error: `TxWardKitError`, with existing error codes and semantics.
- Tagline: Inspect before you sign. License: MIT.
- Original commits, author identities, copyright notices, security fixes and all 102 tests are retained. Existing author email metadata is intentional attribution, not a credential; it is preserved as requested.
- The original project copyright wording remains in LICENSE. Upstream Bitcoin fixture attribution is unchanged. These historical notices are not stale package identifiers.

Both the connected GitHub account and the credential manager used by native Git authenticated as `dansonofbass`. Before pushing, the existing public repository had no commits, heads or tags: GitHub returned HTTP 409 (`Git Repository is empty`) and Git advertised no refs. No replacement repository was created.

## Validation and artifact

The complete mandatory `npm run release:check` passed with exit code 0. Its npm ci, formatting, lint, strict types, 102 tests, coverage, SDK/docs builds, package validators, fresh installed-package consumers and advisory audit all passed. Separate npm pack dry-run and packing passed. Earlier artifacts under the former package name were not reused.

Coverage: lines 96.96% (480/495), functions 100% (83/83), branches 95.60% (631/660), statements 97.17% (516/531). Test count remains 102; no tests were removed, weakened or added to inflate coverage.

Package: `txwardkit-0.1.0.tgz`; compressed size 44,564 bytes; unpacked size 190,271 bytes; ten intended files. SHA-256:

```text
5f6a4a14ec45e5f6ddb9d8c389e8cbababe58ee17fd9bb35dc333d86dc4bcfe8
```

Installed ESM/CJS and TypeScript consumers, the new public error name, actual npm-installed `txwardkit` command, CLI success/warning/blocked/unknown/error paths, both README examples and the TypeScript example passed. Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2 executed real SDK operations with zero network requests. The local aggregate ran on Windows with Node 24.18.0. Remote matrix results remain separate.

The new package, CLI, ESM/CommonJS imports, TypeScript declarations, README examples, documentation links, installed-package paths and browser globals are covered by the rebranded consumer scripts. SDK logic and stable rule IDs are unchanged. The static site output is `docs/_site`; deployment is not performed.

The public registry lookup for `txwardkit` returned HTTP 404 (`Not found`) on 2026-12-18. Dependency registry requests succeeded. The name is not reserved, and registration rights remain subject to npm. No npm publication has occurred.

Gitleaks 8.30.1 scanned the existing complete Git history and an exact tracked-file snapshot with zero findings in each publishing scope. Reports are redacted and stored only in the ignored local research directory. A separate privacy scan of 106 unique historical blobs found no embedded email addresses or machine-specific home paths. Existing commit author metadata is preserved intentionally. A cache-inclusive diagnostic found 61 pattern matches confined to ignored browser/npm caches and research material; none is tracked or included in the tarball.

## Initial push preflight

The validated source rebrand is commit `97937283e46d9b0052e76585d86a9c9463f78ab6` (`chore: rebrand package and CLI as TxWardKit`). The following report commit records this preflight evidence. All 12 source-module syntax trees match the original implementation after reversing brand substitutions; original project and fixture license files are byte-for-byte unchanged.

The destination is checked again immediately before the normal push of main. This committed document is a pre-push snapshot: the resulting full local/remote hashes and live Actions status are post-push observations reported in the final handoff. No remote success is inferred from local checks, and no self-referential commit hash is embedded in its own contents.

No force push, history rewrite, new remote repository, npm publication, GitHub release/tag, repository topic, organization setting, website repository or documentation deployment is authorized by this task.

## Remaining limits

Version 0.1.0 is experimental and unaudited. Static inspection does not verify chain state, signatures, balances, intrinsic gas, contract execution or L2 fees. Required unknowns fail closed unless the application explicitly opts out. See SECURITY.md and docs/threat-model.md for the supported boundary.
