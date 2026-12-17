import { defineConfig } from 'tsup';
import { rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
export default defineConfig(async () => {
  const output = resolve('dist');
  if (dirname(output) !== process.cwd())
    throw new Error('Invalid build output path');
  await rm(output, { recursive: true, force: true });
  return [
    {
      entry: ['src/index.ts'],
      format: ['esm', 'cjs'],
      dts: true,
      target: 'es2022',
      platform: 'neutral',
    },
    {
      entry: { cli: 'src/cli.ts' },
      format: ['esm'],
      target: 'node22',
      platform: 'node',
    },
  ];
});
