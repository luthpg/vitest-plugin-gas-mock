import { copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts', 'src/setup.ts'],
  format: ['esm', 'cjs'],
  outDir: 'dist',
  clean: true,
  dts: true,
  fixedExtension: true,
  publint: true,
  deps: {
    neverBundle: ['vitest', './runtime/map.json'],
  },
  copy: [{ from: 'generated/map.json', to: 'dist/runtime' }],
  plugins: [
    {
      name: 'external-map-json',
      resolveId(id) {
        if (id === '../../generated/map.json') {
          return { id: './runtime/map.json', external: true };
        }
      },
    },
  ],
  onSuccess() {
    for (const name of ['index', 'setup']) {
      const dmts = resolve('dist', `${name}.d.mts`);
      const dts = resolve('dist', `${name}.d.ts`);
      if (existsSync(dmts) && !existsSync(dts)) {
        copyFileSync(dmts, dts);
      }
    }
  },
});
