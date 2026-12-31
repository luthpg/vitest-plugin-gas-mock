import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mergeConfig, type Plugin } from 'vitest/config';
import { mockGas } from '../src/plugin';

const EXPECTED_SETUP_PATH = path.resolve(__dirname, '../src/setup');
const REPO_ROOT = path.resolve(__dirname, '..');

type ConfigHookFn = Extract<Plugin['config'], (...args: never[]) => unknown>;
type ConfigHookInput = Parameters<ConfigHookFn>[0];

function runConfigHook(config: ConfigHookInput): {
  returned: unknown;
  config: ConfigHookInput;
} {
  const plugin = mockGas();
  expect(typeof plugin.config).toBe('function');
  const hook = plugin.config as ConfigHookFn;
  const returned = Reflect.apply(hook, undefined, [
    config,
    { mode: 'test', command: 'serve' },
  ]);
  return { returned, config };
}

describe('mockGas plugin', () => {
  it('exposes the canonical plugin name', () => {
    expect(mockGas().name).toBe('vitest-plugin-gas-mock');
  });

  it('adds the bundled setup file when test.setupFiles is undefined', () => {
    const emptyConfig: ConfigHookInput = {};
    const emptyResult = runConfigHook(emptyConfig);
    expect(emptyResult.returned).toBeUndefined();
    expect(emptyConfig.test?.setupFiles).toEqual([EXPECTED_SETUP_PATH]);

    const testOnlyConfig: ConfigHookInput = { test: {} };
    const testOnlyResult = runConfigHook(testOnlyConfig);
    expect(testOnlyResult.returned).toBeUndefined();
    expect(testOnlyConfig.test?.setupFiles).toEqual([EXPECTED_SETUP_PATH]);
  });

  it('prepends the bundled setup file before an existing setupFiles string without duplication', () => {
    const config: ConfigHookInput = {
      test: { setupFiles: './tests/custom-setup.ts' },
    };
    const { returned } = runConfigHook(config);
    expect(returned).toBeUndefined();
    expect(config.test?.setupFiles).toEqual([
      EXPECTED_SETUP_PATH,
      './tests/custom-setup.ts',
    ]);

    // Vite's mergeConfig must not duplicate user setupFiles when the hook returns void
    const merged = returned ? mergeConfig(config, returned) : config;
    expect(merged.test?.setupFiles).toEqual([
      EXPECTED_SETUP_PATH,
      './tests/custom-setup.ts',
    ]);
  });

  it('prepends the bundled setup file before an existing setupFiles array without mutating the original array or duplicating', () => {
    const existing = ['./tests/a.ts', './tests/b.ts'];
    const config: ConfigHookInput = { test: { setupFiles: existing } };
    const { returned } = runConfigHook(config);

    expect(returned).toBeUndefined();
    expect(config.test?.setupFiles).toEqual([
      EXPECTED_SETUP_PATH,
      './tests/a.ts',
      './tests/b.ts',
    ]);
    expect(existing).toEqual(['./tests/a.ts', './tests/b.ts']);

    // Calling the hook again (or if setupFilePath was already present) must stay deduplicated
    runConfigHook(config);
    expect(config.test?.setupFiles).toEqual([
      EXPECTED_SETUP_PATH,
      './tests/a.ts',
      './tests/b.ts',
    ]);
  });

  it('runs user setupFiles once after GAS globals are injected in a real Vitest run', () => {
    const tempDir = mkdtempSync(path.join(tmpdir(), 'vitest-gas-mock-setup-'));
    try {
      const pluginUrl = pathToFileURL(
        path.resolve(REPO_ROOT, 'src/plugin.ts'),
      ).href;
      const userSetupPath = path.join(tempDir, 'user-setup.mjs');
      const testFilePath = path.join(tempDir, 'check.test.mjs');
      const configPath = path.join(tempDir, 'vitest.config.mjs');

      writeFileSync(
        userSetupPath,
        [
          'globalThis.__userSetupRuns = (globalThis.__userSetupRuns || 0) + 1;',
          'globalThis.__hasGasInUserSetup = typeof globalThis.SpreadsheetApp === "function";',
        ].join('\n'),
      );

      writeFileSync(
        testFilePath,
        [
          'import { expect, it } from "vitest";',
          'it("injects GAS globals before user setupFiles and runs user setup once", () => {',
          '  expect(globalThis.__userSetupRuns).toBe(1);',
          '  expect(globalThis.__hasGasInUserSetup).toBe(true);',
          '  expect(typeof globalThis.SpreadsheetApp).toBe("function");',
          '});',
        ].join('\n'),
      );

      writeFileSync(
        configPath,
        [
          `import { mockGas } from ${JSON.stringify(pluginUrl)};`,
          'export default {',
          `  root: ${JSON.stringify(tempDir)},`,
          '  plugins: [mockGas()],',
          '  test: {',
          '    globals: true,',
          '    include: ["check.test.mjs"],',
          `    setupFiles: [${JSON.stringify(userSetupPath)}],`,
          '  },',
          '};',
        ].join('\n'),
      );

      const vitestBin = path.resolve(
        REPO_ROOT,
        'node_modules/vitest/vitest.mjs',
      );
      execFileSync(
        process.execPath,
        [vitestBin, 'run', '--config', configPath],
        {
          cwd: REPO_ROOT,
          stdio: 'pipe',
          timeout: 30_000,
        },
      );
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  }, 30_000);
});
