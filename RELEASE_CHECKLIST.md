# Release checklist

## Local gates

- Run `npm ci` and `npm run release:check` from Node 22.18+ or 24.11+ LTS (the development toolchain's minimums).
- Review actual coverage, audit output, package file allowlist and packed consumer results.
- Review ENGINEERING_REPORT.md and remaining limitations. Passing static checks do not establish transaction safety.
- Run `npm pack --dry-run` and inspect the tarball. Do not publish cached or stale output.
- Confirm clean local commits and no credentials or private fixtures.

## Owner-controlled first publication

External actions below require explicit owner approval; none is authorized by local validation.

1. Recheck public npm name and GitHub repository availability. A 404 does not reserve a name or prove absence of a private repository.
2. Create the repository `dansonofbass/txguard` only after owner approval; push the reviewed main branch separately. Description: “Offline transaction inspection and configurable policy enforcement for Bitcoin and Ethereum.”
3. Enable private vulnerability reporting and branch protections. Configure the `npm-release` environment with required owner approval; environment existence alone is not a protection.
4. Wait for real CI results on Linux/Windows and both Node lines. Do not claim them based on local results.
5. Authenticate as the owner with npm using the account's current 2FA requirements. Recheck `npm view txguard`; use `@dansonofbass/txguard` only if required, updating package name, lockfile, examples and tests consistently.
6. For an initial package with no trusted-publisher configuration, perform the approved initial `npm publish --access public` interactively using the owner's credentials. Verify package ownership, contents and public registry version. Do not assume OIDC is already configured.
7. Configure the package's trusted publisher in npm: owner/repository `dansonofbass/txguard`, workflow `release.yml`, environment `npm-release`. Follow [current npm requirements](https://docs.npmjs.com/trusted-publishers/), including Node 22.14+, npm 11.5.1+, GitHub-hosted runners, and publisher activation deadlines.
8. Create the public release and tag only with approval, using the factual 0.1.0 changelog. Remove the unpublished wording only after publication is verified.

## Subsequent releases

Update the version and lockfile, changelog, reports and tested CLI version together. Review and merge changes. Owner explicitly dispatches `release.yml` from main and approves the protected npm-release environment. The workflow reruns mandatory checks before OIDC publishing with provenance. Pushes and PRs never publish. Confirm npm and GitHub release contents after the action completes.

## Documentation

Run `npm run build:docs`. After owner approval, deploy `docs/.vitepress/dist` to a chosen static host. No hosting account, domain, repository or deployment was created automatically. A playground is optional and deferred.
