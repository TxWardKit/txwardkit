# Contributing

For development, use Node.js 22.18+ or 24.11+ LTS and npm, matching the build tool's engine requirements. The published SDK targets Node 22.14+ and 24. On PowerShell installations where npm.ps1 is disabled, use `npm.cmd` without changing execution policy.

```sh
npm ci
npm run release:check
```

The release check reinstalls from the lockfile, checks formatting/lint/types, runs tests and coverage, builds SDK and documentation, validates package exports, tests the packed package in an isolated temporary directory, and audits dependencies. Browser consumer tests run Chromium, Firefox and WebKit. Set `PLAYWRIGHT_BROWSERS_PATH` to an absolute browser cache path (or `.browser-cache` inside this workspace), then run `npx playwright install chromium firefox webkit`. Browser installation is development tooling only. `TXWARDKIT_BROWSERS` can select a subset for targeted diagnosis; mandatory release validation uses the full default set.

Add a regression test for behavior changes, especially unknown propagation, monetary bounds and metadata consistency. Use synthetic data without private keys, real funds or wallet information. Property tests have fixed seeds. Keep changes focused, explain their behavior, and use conventional commit messages. Do not make claims about audits or security guarantees.

Tests under `tests/` use real parser behavior, with synthetic fixture builders in `tests/fixtures.ts`. Public protocol examples and upstream Bitcoin size vectors are attributed in `tests/fixtures/README.md`, with the upstream license retained. No signing material is stored or used. Coverage gates target SDK code; the standalone CLI is checked through actual packed execution.

Run `npm run format` before submitting. The static documentation builder uses local Markdown and has no development server. Its output is `docs/_site` for convenient static-host deployment. Do not commit generated output, tarballs, cache contents or credentials.

Security issues follow [SECURITY.md](SECURITY.md). Publication requires explicit owner approval. Contributor conduct follows [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
