import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
const npmCli =
  process.env.npm_execpath ??
  join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
for (const args of [
  ['ci'],
  ...[
    'format:check',
    'lint',
    'typecheck',
    'test',
    'test:coverage',
    'build',
    'build:docs',
    'check:package',
    'test:consumer',
  ].map((name) => ['run', name]),
  ['audit', '--audit-level=low'],
]) {
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    stdio: 'inherit',
    env: { ...process.env, TXWARDKIT_BROWSERS: 'chromium,firefox,webkit' },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
