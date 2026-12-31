import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vitest/config';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function mockGas(): Plugin {
  const setupFilePath = resolve(__dirname, 'setup');

  return {
    name: 'vitest-plugin-gas-mock',
    config: (config) => {
      const existingSetupFiles = config.test?.setupFiles
        ? Array.isArray(config.test.setupFiles)
          ? config.test.setupFiles
          : [config.test.setupFiles]
        : [];
      const filteredSetupFiles = existingSetupFiles.filter(
        (file) => file !== setupFilePath,
      );

      config.test = {
        ...config.test,
        setupFiles: [setupFilePath, ...filteredSetupFiles],
      };
    },
  };
}
