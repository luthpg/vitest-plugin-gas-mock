# Changelog

All notable changes to `@ciderjs/vitest-plugin-gas-mock` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.1] - 2026-12-31

### Fixed

- **`mockGas()` `test.setupFiles` ordering and deduplication (`src/plugin.ts`)**: Mutate `config.test.setupFiles` in place (returning `void`) and prepend the bundled setup file without duplicates so user `setupFiles` run once and have GAS globals available during setup (unless `sequence.setupFiles` is `'parallel'`).
- **Property and nested class Proxy caching (`src/runtime/factory.ts`)**: Cache resolved proxies for `classDef.p` (e.g., `Sheets.Spreadsheets.Values`) and nested classes (`nestedClassName`) per mock instance so spy assertions (`toHaveBeenCalled()`, etc.) observe the same mock reference across accesses, and restore default mock implementations automatically after `vi.resetAllMocks()` / `mockReset: true`.
- **`Function.prototype` method name collisions, direct assignment, and `vi.spyOn` support (`src/runtime/factory.ts`)**: Replace `Reflect.has(target, prop)` / direct target assignment with internal `Map` caches (`methodCache` / `assignedProps`) and Proxy traps (`has`, `getOwnPropertyDescriptor`, `defineProperty`, `set`, `deleteProperty`) so GAS methods named `apply`, `call`, `bind`, `name`, `length`, or `toString` are mocked properly while preserving explicit assignment, `delete`, and `vi.spyOn` / `mockRestore()`.
- **Property-level `mockChain` overrides (`src/runtime/factory.ts`, `src/runtime/helpers.ts`)**: Honor `getOverride` on `classDef.p` property definitions (including Auto-Proxy Fallback for GAS class properties) with versioned caching until re-registration or `clearMocks()`.
- **Non-function `mockChain` type safety (`src/runtime/helpers.ts`)**: Removed `| any` from the non-function branch of `MockChainValue<Target>` so invalid override values on property and enum targets are rejected at compile time.
- **Generator exit code (`generator/index.ts`)**: Set `process.exitCode = 1` when `generateGasMap()` fails.

### Changed

- Declared `@types/google-apps-script` (`^2.0.0`) explicitly in `peerDependencies` and documented it in `README.md` / `README.ja.md`.
- Unified `engines.node` to `^22.12.0 || >=24.0.0` across the CiderLabs GAS OSS ecosystem.
- Removed legacy `.npmignore` in favor of `package.json` `"files": ["dist"]` as the Single Source of Truth.
- Added `prepublishOnly` script to `package.json`.

### Added

- Japanese README (`README.ja.md`) and `CHANGELOG.md`.
- CI verification for direct Node.js loading of built `dist/index.{mjs,cjs}` and `dist/setup.{mjs,cjs}`, required tarball file checks, packed tarball TypeScript type resolution smoke test, and Vitest 4 compatibility job.
- Guardrails in `.github/workflows/publish.yml` defaulting `workflow_dispatch` `dry_run` to `true` and requiring an exact `v<version>` tag ref for live publishes.
- Documentation note on automatic chaining limitations for `object` / `any` return types.

## [1.0.0] - 2026-12-29

### Added

- Stabilized `1.x` SemVer contract across package `exports` (`.` and `./setup`), public functions (`mockGas`, `mockChain`, `clearMocks`), and public types (`GasRegistry`, `DeepPartial`).
- Updated `package.json` homepage URL to `https://ciderlabs.link/docs/vitest-plugin-gas-mock`.

## [0.5.0] - 2026-12-29

### Changed

- Exported `GasRegistry` and `DeepPartial` from the public package entrypoint (`src/index.ts`).
- Renamed internal plugin name from `'vite-plugin-gasmock'` to `'vitest-plugin-gas-mock'`.
- Added Auto-Proxy Fallback for multi-layer `DeepPartial` return objects in `mockChain`.
- Completed `GasRegistry` global coverage (all 64 globals from `@types/google-apps-script`) and FQN namespace resolution.
- Added upstream `@types/google-apps-script` sync guardrail test.
