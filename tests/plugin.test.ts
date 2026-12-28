import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Plugin } from 'vitest/config';
import { mockGas } from '../src/plugin';

const EXPECTED_SETUP_PATH = path.resolve(__dirname, '../src/setup');

type ConfigHookFn = Extract<Plugin['config'], (...args: never[]) => unknown>;
type ConfigHookInput = Parameters<ConfigHookFn>[0];

function runConfigHook(config: ConfigHookInput): unknown {
  const plugin = mockGas();
  expect(typeof plugin.config).toBe('function');
  const hook = plugin.config as ConfigHookFn;
  return Reflect.apply(hook, undefined, [
    config,
    { mode: 'test', command: 'serve' },
  ]);
}

describe('mockGas plugin', () => {
  it('exposes the canonical plugin name', () => {
    expect(mockGas().name).toBe('vitest-plugin-gas-mock');
  });

  it('adds the bundled setup file when test.setupFiles is undefined', () => {
    expect(runConfigHook({})).toEqual({
      test: { setupFiles: [EXPECTED_SETUP_PATH] },
    });
    expect(runConfigHook({ test: {} })).toEqual({
      test: { setupFiles: [EXPECTED_SETUP_PATH] },
    });
  });

  it('preserves an existing setupFiles string and appends the bundled setup file', () => {
    expect(
      runConfigHook({
        test: { setupFiles: './tests/custom-setup.ts' },
      }),
    ).toEqual({
      test: { setupFiles: ['./tests/custom-setup.ts', EXPECTED_SETUP_PATH] },
    });
  });

  it('preserves an existing setupFiles array without mutating it', () => {
    const existing = ['./tests/a.ts', './tests/b.ts'];
    const result = runConfigHook({ test: { setupFiles: existing } });

    expect(result).toEqual({
      test: {
        setupFiles: ['./tests/a.ts', './tests/b.ts', EXPECTED_SETUP_PATH],
      },
    });
    expect(existing).toEqual(['./tests/a.ts', './tests/b.ts']);
  });
});
