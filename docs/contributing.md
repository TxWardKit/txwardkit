# Development and release

Install dependencies with `npm ci`, format with `npm run format`, and run `npm run release:check`. See [contribution instructions](https://github.com/dansonofbass/txguard/blob/main/CONTRIBUTING.md) after repository publication. Locally, CONTRIBUTING.md in the repository root is authoritative.

The owner controls first npm publication, trusted publisher configuration, GitHub repository creation and documentation deployment. RELEASE_CHECKLIST.md describes the sequence and explicit approval boundary. Ordinary pushes and pull requests do not publish packages.

The static documentation output is `docs/.vitepress/dist`. Any static host can serve it after owner approval. No deployment is performed by local validation. Optional browser playground work is deferred until mandatory release validation passes.

Version 0.1.0 introduces local Bitcoin and Ethereum inspection, policy findings, intent checks, reports and CLI. It is experimental and unaudited; see CHANGELOG.md for factual release notes and ENGINEERING_REPORT.md for measured validation results.
