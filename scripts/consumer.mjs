import { mkdtemp, writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const root = resolve('.');
process.env.PLAYWRIGHT_BROWSERS_PATH ??= join(root, '.browser-cache');
const { chromium } = await import('playwright');
const npmCli =
  process.env.npm_execpath ??
  join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
const npm = 'npm';
function run(command, args, cwd, expected = 0, input) {
  const result = spawnSync(
    command === npm ? process.execPath : command,
    command === npm ? [npmCli, ...args] : args,
    {
      cwd,
      encoding: 'utf8',
      ...(input === undefined ? {} : { input }),
    },
  );
  assert.equal(
    result.status,
    expected,
    `${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`,
  );
  return result.stdout;
}
const packed = JSON.parse(run(npm, ['pack', '--json'], root))[0];
assert(
  packed.files.every((f) =>
    /^(dist\/|README.md$|LICENSE$|SECURITY.md$|CHANGELOG.md$|package.json$)/.test(
      f.path,
    ),
  ),
);
const temp = await mkdtemp(join(tmpdir(), 'txguard-consumer-'));
await writeFile(
  join(temp, 'package.json'),
  JSON.stringify({ private: true, type: 'module' }),
);
run(
  npm,
  [
    'install',
    resolve(packed.filename),
    '--ignore-scripts',
    '--cache',
    join(root, '.npm-cache'),
  ],
  temp,
);
const sample = `const tx={to:'0x1111111111111111111111111111111111111111',chainId:1,value:1000000n,gas:21000n,gasPrice:10n};const report=inspectEthereum({transaction:tx,policy:{maxFee:300000n}});if(report.fee.value!==210000n||report.decision!=='passed')throw Error('Incorrect inspection');`;
await writeFile(
  join(temp, 'esm.mjs'),
  `import {inspectEthereum} from 'txguard';${sample}`,
);
await writeFile(
  join(temp, 'cjs.cjs'),
  `const {inspectEthereum}=require('txguard');${sample}`,
);
run(process.execPath, ['esm.mjs'], temp);
run(process.execPath, ['cjs.cjs'], temp);
for (const extension of ['mts', 'cts']) {
  await writeFile(
    join(temp, `types.${extension}`),
    `import { inspectEthereum, type Report } from 'txguard';const r:Report=inspectEthereum({transaction:{value:1n}});void r;`,
  );
  run(
    process.execPath,
    [
      join(root, 'node_modules/typescript/bin/tsc'),
      '--strict',
      '--noEmit',
      '--skipLibCheck',
      '--target',
      'ES2022',
      '--module',
      'NodeNext',
      '--moduleResolution',
      'NodeNext',
      `types.${extension}`,
    ],
    temp,
  );
}
const cli = join(temp, 'node_modules/txguard/dist/cli.js');
assert.match(run(process.execPath, [cli, '--version'], temp), /0\.1\.0/);
assert.match(run(process.execPath, [cli, '--help'], temp), /Usage/);
await writeFile(
  join(temp, 'transaction.json'),
  '{"to":"0x1111111111111111111111111111111111111111","chainId":1,"value":"1000000","gas":"21000","gasPrice":"10"}',
);
for (const [policy, exit] of [
  [{ maxFee: '300000' }, 0],
  [{ maxFee: '1' }, 1],
  [{ requiredInformation: ['finalSize'] }, 2],
]) {
  await writeFile(join(temp, 'policy.json'), JSON.stringify(policy));
  const output = run(
    process.execPath,
    [
      cli,
      'inspect',
      'ethereum',
      '--file',
      'transaction.json',
      '--policy',
      'policy.json',
      '--format',
      'json',
    ],
    temp,
    exit,
  );
  assert.equal(JSON.parse(output).fee.value, '210000');
}
run(
  process.execPath,
  [cli, 'inspect', 'ethereum', '--file', 'transaction.json'],
  temp,
  2,
);
run(
  process.execPath,
  [cli, 'inspect', 'ethereum', '--file', 'missing.json'],
  temp,
  3,
);
run(process.execPath, [cli, '--bad-flag'], temp, 3);
run(
  process.execPath,
  [cli, 'inspect', 'ethereum', '--file', '-'],
  temp,
  2,
  await readFile(join(temp, 'transaction.json'), 'utf8'),
);
await writeFile(
  join(temp, 'browser-entry.mjs'),
  `import {inspectEthereum,inspectBitcoin,serializeReport} from 'txguard';${sample}globalThis.txguardResult=JSON.parse(serializeReport(report));globalThis.bitcoinResult=inspectBitcoin({format:'raw',network:'mainnet',data:'0100000001'+'11'.repeat(32)+'0000000000ffffffff010100000000000000015100000000'}).fee.status;`,
);
await build({
  entryPoints: [join(temp, 'browser-entry.mjs')],
  outfile: join(temp, 'browser.js'),
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  tsconfig: join(root, 'tsconfig.json'),
});
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  let networkRequests = 0;
  await page.route('**/*', (route) => {
    networkRequests++;
    return route.abort();
  });
  await page.setContent('<!doctype html><title>TxGuard consumer</title>');
  await page.addScriptTag({
    content: await readFile(join(temp, 'browser.js'), 'utf8'),
  });
  assert.equal(
    await page.evaluate(() => globalThis.txguardResult.fee.value),
    '210000',
  );
  assert.equal(await page.evaluate(() => globalThis.bitcoinResult), 'unknown');
  assert.equal(networkRequests, 0);
} finally {
  await browser.close();
}
// Execute the shipped README example against the installed package.
const readme = await readFile('README.md', 'utf8');
const snippets = [...readme.matchAll(/```(?:js|javascript)\n([\s\S]*?)```/g)];
for (let i = 0; i < snippets.length; i++) {
  await writeFile(join(temp, `readme-${i}.mjs`), snippets[i][1]);
  run(process.execPath, [`readme-${i}.mjs`], temp);
}
await mkdir('.research', { recursive: true });
const result = {
  package: packed.filename,
  size: packed.size,
  unpackedSize: packed.unpackedSize,
  files: packed.files.map((f) => f.path),
  esm: true,
  commonjs: true,
  typescriptESM: true,
  typescriptCommonJS: true,
  browser: 'Chromium headless: Ethereum and Bitcoin; zero network requests',
  cliExitCodes: [0, 1, 2, 3],
  readmeExamples: snippets.length,
  node: process.version,
  platform: process.platform,
  temp,
};
await writeFile(
  '.research/consumer-result.json',
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 2));
