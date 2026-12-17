# TxWardKit release checklist

## Initial GitHub push

The destination already exists: [TxWardKit/txwardkit](https://github.com/TxWardKit/txwardkit). Do not create a replacement repository. The current authorization covers rebranding, local validation and the initial push of the complete existing history to main.

- Verify both the connected account and Git Credential Manager authenticate as `dansonofbass`.
- Verify the destination has no commits or refs immediately before pushing. Stop if unexpected remote content exists.
- Preserve original commits, author metadata, MIT notices and upstream fixture attribution. Never force-push or rewrite history.
- Scan tracked files and the complete Git history for secrets and unintended private information.
- Run the complete local release checks and verify all 102 tests.
- Generate a fresh `txwardkit-0.1.0.tgz` and record its SHA-256.
- Configure origin as `https://github.com/TxWardKit/txwardkit.git` and push main normally.
- Compare the full local and remote commit hashes; report the actual Actions run status.

GitHub CLI is optional. Native Git with the existing credential manager can push the complete history. A connector-created snapshot or flattened upload is not a substitute for a Git push.

## Local validation

Use Node 22.18+ or 24.11+ for development. The SDK supports Node 22.14+ and 24. Set `PLAYWRIGHT_BROWSERS_PATH` to the workspace's `.browser-cache`, then install development browsers with `npx playwright install chromium firefox webkit` if missing.

```sh
npm ci
npm run release:check
npm pack --dry-run
npm pack
```

The aggregate runs formatting, lint, strict type checking, tests, coverage, SDK/docs builds, package validation, fresh installed-package consumers and advisory auditing. It enforces Chromium, Firefox and WebKit. Verify `txwardkit` imports, the CLI executable, both declaration formats, exactly ten package files, and the checksum recorded in FINAL_REVIEW.md. Repack after source or packaged-documentation changes.

## Separate future approvals

Stop after the initial push and status report. npm publication, GitHub releases/tags, repository topics, organization settings, a website repository and documentation deployment are not part of the current authorization.

The npm package name is `txwardkit`, version 0.1.0, maintained by `dansonofbass`. Recheck registry availability before a later approved publication; a 404 does not reserve a name. First account-authenticated publication and later trusted-publisher configuration require separate owner instructions.

Any later npm trusted publisher must identify organization `TxWardKit`, repository `txwardkit`, workflow `release.yml` and environment `npm-release`. The existing release workflow is manually dispatched from main and never publishes on pushes or pull requests. Its environment protection and npm relationship are not configured by this task.

The custom documentation builder writes to `docs/_site` using `npm run build:docs`. No deployment is performed during validation. Version 0.1.0 remains experimental and has not received an independent security audit.
