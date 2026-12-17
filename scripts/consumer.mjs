import { mkdtemp, writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const root = resolve('.');
process.env.PLAYWRIGHT_BROWSERS_PATH ??= join(root, '.browser-cache');
const browserTypes = await import('playwright');
const browsers = (
  process.env.TXWARDKIT_BROWSERS ?? 'chromium,firefox,webkit'
).split(',');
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
console.log('Packed release artifact; installing isolated consumer.');
assert.deepEqual(
  packed.files.map((f) => f.path).sort(),
  [
    'CHANGELOG.md',
    'LICENSE',
    'README.md',
    'SECURITY.md',
    'dist/cli.js',
    'dist/index.cjs',
    'dist/index.d.cts',
    'dist/index.d.ts',
    'dist/index.js',
    'package.json',
  ].sort(),
);
const temp = await mkdtemp(join(tmpdir(), 'txwardkit-consumer-'));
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
  `import {inspectEthereum,TxWardKitError} from 'txwardkit';if(new TxWardKitError('INVALID_INPUT','Synthetic input').name!=='TxWardKitError')throw Error('Incorrect public error name');${sample}`,
);
await writeFile(
  join(temp, 'cjs.cjs'),
  `const {inspectEthereum}=require('txwardkit');${sample}`,
);
run(process.execPath, ['esm.mjs'], temp);
run(process.execPath, ['cjs.cjs'], temp);
console.log('ESM and CommonJS consumer operations passed.');
for (const extension of ['mts', 'cts']) {
  await writeFile(
    join(temp, `types.${extension}`),
    `import { inspectEthereum, type Report } from 'txwardkit';const r:Report=inspectEthereum({transaction:{value:1n}});void r;`,
  );
  run(
    process.execPath,
    [
      join(root, 'node_modules/typescript/bin/tsc'),
      '--strict',
      '--noEmit',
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
await writeFile(
  join(temp, 'example.ts'),
  await readFile('examples/inspect.ts', 'utf8'),
);
run(
  process.execPath,
  [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--strict',
    '--target',
    'ES2022',
    '--module',
    'NodeNext',
    '--moduleResolution',
    'NodeNext',
    '--outDir',
    'compiled',
    'example.ts',
  ],
  temp,
);
run(process.execPath, ['compiled/example.js'], temp);
console.log('TypeScript declarations and example passed.');
const cli = join(temp, 'node_modules/txwardkit/dist/cli.js');
assert.match(run(process.execPath, [cli, '--version'], temp), /0\.1\.0/);
assert.match(
  run(npm, ['exec', '--offline', '--', 'txwardkit', '--version'], temp),
  /0\.1\.0/,
);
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
await writeFile(join(temp, 'bad-policy.json'), '{"maxFe":"1"}');
run(
  process.execPath,
  [
    cli,
    'inspect',
    'ethereum',
    '--file',
    'transaction.json',
    '--policy',
    'bad-policy.json',
  ],
  temp,
  3,
);
run(
  process.execPath,
  [
    cli,
    'inspect',
    'ethereum',
    '--file',
    'transaction.json',
    '--format',
    'yaml',
  ],
  temp,
  3,
);
await writeFile(join(temp, 'large.json'), ' '.repeat(2000001));
run(
  process.execPath,
  [cli, 'inspect', 'ethereum', '--file', 'large.json'],
  temp,
  3,
);
await writeFile(
  join(temp, 'raw.hex'),
  '0100000001' +
    '11'.repeat(32) +
    '0000000000ffffffff010100000000000000015100000000',
);
run(
  process.execPath,
  [
    cli,
    'inspect',
    'bitcoin',
    '--hex-file',
    'raw.hex',
    '--network',
    'regtest',
    '--format',
    'markdown',
  ],
  temp,
  2,
);
run(
  process.execPath,
  [cli, 'inspect', 'bitcoin', '--hex-file', 'raw.hex'],
  temp,
  3,
);
await writeFile(
  join(temp, 'approval.json'),
  JSON.stringify({
    to: '0x1111111111111111111111111111111111111111',
    data:
      '0x095ea7b3' + '0'.repeat(24) + '22'.repeat(20) + '0'.repeat(63) + '1',
  }),
);
await writeFile(
  join(temp, 'warning-policy.json'),
  '{"allowUnknownCalldata":false}',
);
assert.match(
  run(
    process.execPath,
    [
      cli,
      'inspect',
      'ethereum',
      '--file',
      'approval.json',
      '--policy',
      'warning-policy.json',
    ],
    temp,
  ),
  /warning: ethereum.selector-semantics/,
);
run(
  process.execPath,
  [cli, 'inspect', 'ethereum', '--file', '-'],
  temp,
  2,
  await readFile(join(temp, 'transaction.json'), 'utf8'),
);
console.log(
  'Packed CLI success, warning, blocked, unknown and invalid-input checks passed.',
);
await writeFile(
  join(temp, 'browser-entry.mjs'),
  `import {inspectEthereum,inspectBitcoin,serializeReport} from 'txwardkit';${sample}globalThis.txwardkitResult=JSON.parse(serializeReport(report));globalThis.bitcoinResult=inspectBitcoin({format:'raw',network:'mainnet',data:'0100000001'+'11'.repeat(32)+'0000000000ffffffff010100000000000000015100000000'}).fee.status;`,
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
const browserResults = [];
for (const name of browsers) {
  assert(
    ['chromium', 'firefox', 'webkit'].includes(name),
    'Unsupported browser selection',
  );
  const browser = await browserTypes[name].launch({ headless: true });
  try {
    const page = await browser.newPage();
    let networkRequests = 0;
    await page.route('**/*', (route) => {
      networkRequests++;
      return route.abort();
    });
    await page.setContent('<!doctype html><title>TxWardKit consumer</title>');
    await page.addScriptTag({
      content: await readFile(join(temp, 'browser.js'), 'utf8'),
    });
    assert.equal(
      await page.evaluate(() => globalThis.txwardkitResult.fee.value),
      '210000',
    );
    assert.equal(
      await page.evaluate(() => globalThis.bitcoinResult),
      'unknown',
    );
    assert.equal(networkRequests, 0);
    browserResults.push({ name, version: browser.version(), networkRequests });
  } finally {
    await browser.close();
  }
}
console.log(
  'Actual browser Bitcoin and Ethereum operations passed with no network requests.',
);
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
  browsers: browserResults,
  cliExitCodes: [0, 1, 2, 3],
  readmeExamples: snippets.length,
  typescriptExamples: 1,
  node: process.version,
  platform: process.platform,
  temp,
};
await writeFile(
  '.research/consumer-result.json',
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 2));
