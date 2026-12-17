# Release checklist

## Local validation

- Use Node 22.18+ or 24.11+ for the development toolchain. The SDK runtime floor is Node 22.14/24.
- Set `PLAYWRIGHT_BROWSERS_PATH` to the workspace's `.browser-cache` (or another absolute cache path), then run `npx playwright install chromium firefox webkit`. Linux CI adds `--with-deps`.
- Run `npm ci` and `npm run release:check`. The aggregate includes all mandatory quality/build/package/consumer/audit gates and forces all three browsers.
- Run `npm pack --dry-run` and `npm pack`; inspect the ten-file allowlist and compare the SHA-256 with FINAL_REVIEW.md. Repack after every source or packaged-documentation change; checksums from earlier reviews no longer apply.
- Review report-integrity behavior, metadata assumptions and unsupported formats. Live reports cannot be reconstructed from JSON.
- Confirm a clean working tree and real remote CI results before the owner chooses to publish.

## GitHub publication — only after explicit owner approval

These are operator instructions, not actions performed by the review. Commands assume GitHub CLI is already available and authenticated as the owner. A public 404 does not prove the absence of a private repository.

```sh
gh auth status
gh repo view dansonofbass/txguard
```

Only after confirming the repository is absent and approving creation:

```sh
gh repo create dansonofbass/txguard --public --source=. --remote=origin --description "Offline transaction inspection and configurable policy enforcement for Bitcoin and Ethereum."
git remote -v
git push -u origin main
```

Do not overwrite an existing origin or repository. Enable private vulnerability reporting, branch protections and the `npm-release` environment with required owner reviewers. Wait for actual CI on Ubuntu/Windows/macOS and Node 22/24. No remote result has yet been verified.

## First npm publication — separate owner approval required

Recheck the public registry and the owner's naming rights. A 404 only means the package is not publicly visible. The preferred package is `txguard`. If the scoped fallback is required, update the name, lockfile, imports, examples, consumer paths and documentation together, then repeat every validation gate.

PowerShell commands (`npm` can replace `npm.cmd` in other shells):

```powershell
npm.cmd view txguard version --registry=https://registry.npmjs.org
npm.cmd view '@dansonofbass/txguard' version --registry=https://registry.npmjs.org
npm.cmd login
npm.cmd whoami
npm.cmd run release:check
npm.cmd pack --dry-run
npm.cmd pack
Get-FileHash -Algorithm SHA256 -LiteralPath ./txguard-0.1.0.tgz
```

After reviewing the exact artifact and approving publication:

```powershell
npm.cmd publish ./txguard-0.1.0.tgz --access public
npm.cmd view txguard@0.1.0 version dist.integrity dist.tarball --json
```

Use the owner's current 2FA/account-authenticated flow. Do not assume an unpublished package already has a trusted publisher. Do not add `--provenance` to a local environment that cannot generate supported attestations. Remove unpublished wording only after registry publication is verified.

## Subsequent OIDC releases

Configure the existing package's npm trusted publisher with owner `dansonofbass`, repository `txguard`, workflow `release.yml`, environment `npm-release`, and publishing permission. Node 22.14+ and npm 11.5.1+ are required by the [official npm documentation](https://docs.npmjs.com/trusted-publishers/); the workflow uses Node 24 on GitHub-hosted runners. Newly created publisher configurations must complete their first successful publish within the documented two-day activation window. Plan this setup for the next approved version rather than attempting to republish 0.1.0.

Update version/lockfile, CLI version, tests and changelog together; validate and review. After explicit owner authorization:

```sh
gh workflow run release.yml --ref main --repo dansonofbass/txguard
```

The owner must then approve the protected environment. The workflow runs the complete gate before `npm publish --access public --provenance`. OIDC and provenance have not been tested against a live package. No ordinary push/PR publishes, and no credentials are stored in workflows.

## Documentation deployment — separate owner approval required

```sh
npm run build:docs
```

The custom Markdown builder's actual output is `docs/_site`; deploy the contents of that directory to an approved static host. It contains index.html, nine other pages and logo.svg. All internal links are relative, so serving it under a subdirectory is supported. No VitePress command, framework cache directory, hosting account or domain is required. No site has been deployed. The playground remains deferred.

Public release tags and GitHub releases also require explicit approval; use the factual 0.1.0 changelog after npm publication is verified. Never imply independent certification, production adoption or remote CI success from local validation.
