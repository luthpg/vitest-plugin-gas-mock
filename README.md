# @ciderjs/vitest-plugin-gas-mock

[English](README.md) | [日本語](README.ja.md) | [Docs](https://ciderlabs.link/docs/vitest-plugin-gas-mock/)

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![npm version](https://img.shields.io/npm/v/@ciderjs/vitest-plugin-gas-mock.svg)](https://www.npmjs.com/package/@ciderjs/vitest-plugin-gas-mock)
[![NPM Downloads](https://img.shields.io/npm/dw/@ciderjs/vitest-plugin-gas-mock)](https://www.npmjs.com/package/@ciderjs/vitest-plugin-gas-mock)
[![GitHub issues](https://img.shields.io/github/issues/luthpg/vitest-plugin-gas-mock.svg)](https://github.com/luthpg/vitest-plugin-gas-mock/issues)

Vitest plugin to mock Google Apps Script (GAS) environment.

## Features

- **Automatic Mocking**: Dynamically generates mocks based on official `@types/google-apps-script`.
- **Enum Support**: Includes support for GAS enums (e.g., `SpreadsheetApp.BorderStyle.SOLID`).
- **Method Chaining**: Supports GAS fluent APIs (e.g., `SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sheet1')`).
- **Global Injection**: Automatically injects mocks into the global scope in tests.
- **`mockChain` Helper**: Easily override return values for complex method paths.

## Installation

```bash
pnpm add -D @ciderjs/vitest-plugin-gas-mock @types/google-apps-script
```

> **Requirements**: Node.js `^22.12.0 || >=24.0.0`, Vitest `^4 || ^5`, `@types/google-apps-script` `^2.0.0` (peer dependency required for public `GasRegistry` / `mockChain` types), TypeScript `>= 5.4` (`mockChain` uses the built-in `NoInfer` utility type).

## Setup

Add the plugin to your `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';
import { mockGas } from '@ciderjs/vitest-plugin-gas-mock';

export default defineConfig({
  plugins: [mockGas()],
  test: {
    globals: true, // Required for global injection
  },
});
```

> **Migration Note (`v0.5.0+` / `v1.0.0`)**: Since `v0.5.0`, the internal plugin `name` returned by `mockGas()` is `'vitest-plugin-gas-mock'` (renamed from `'vite-plugin-gasmock'`). Standard `plugins: [mockGas()]` usage is unaffected; update any custom config that inspects `plugin.name` directly.

## Usage

### Basic Usage

Once configured, GAS services like `SpreadsheetApp`, `DriveApp`, etc., are available globally in your tests.

```typescript
import { it, expect } from 'vitest';

it('should mock SpreadsheetApp', () => {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  expect(ss).toBeDefined();

  const sheet = ss.getSheetByName('MySheet');
  expect(sheet).toBeDefined();
});
```

### Overriding Return Values with `mockChain`

Use `mockChain` to set return values for specific method call paths.

```typescript
import { it, expect } from 'vitest';
import { mockChain } from '@ciderjs/vitest-plugin-gas-mock';

it('should return specific value for a chain', () => {
  const mockValue = 'Hello from mock';

  // Set the override
  mockChain('SpreadsheetApp.getActiveSpreadsheet.getName', mockValue);

  const name = SpreadsheetApp.getActiveSpreadsheet().getName();
  expect(name).toBe(mockValue);
});
```

### Dynamic Return Values

You can pass a callback function to `mockChain` to determine the return value dynamically based on arguments.

```typescript
mockChain('SpreadsheetApp.getActiveSpreadsheet.getSheetByName', (name) => {
  if (name === 'Missing') {
    return null;
  }
  // You can return a partial object (DeepPartial),
  // so you don't need to implement all methods like `activate`, `copy`, etc.
  return {
    getName: () => name,
  };
});
```

### Advanced: Passing Arguments Down Chains & Stateful Mocking

#### Passing Parent Arguments to Child Chains (Auto-Proxy Fallback)

When child method return values depend on arguments passed to earlier methods in a chain (e.g., `openById(id)` → `getSheetByName(sheetName)` → `getRange(a1)` → `getValue()`), use nested `DeepPartial` callbacks with standard closures:

```typescript
import { afterEach, describe, expect, it } from 'vitest';
import { clearMocks, mockChain } from '@ciderjs/vitest-plugin-gas-mock';

describe('Multi-layer chain mocking', () => {
  afterEach(() => {
    clearMocks();
  });

  it('propagates parent arguments while falling back for unmocked methods', () => {
    mockChain('SpreadsheetApp.openById', (spreadsheetId) => ({
      getSheetByName: (sheetName) => {
        if (sheetName === 'Missing') {
          return null;
        }
        return {
          getRange: (a1: string) => ({
            getValue: () => `${spreadsheetId}:${sheetName}:${a1}`,
          }),
        };
      },
    }));

    const ss = SpreadsheetApp.openById('ss-1');
    const sheet = ss.getSheetByName('Sales');
    const range = sheet?.getRange('A1');

    expect(range?.getValue()).toBe('ss-1:Sales:A1');

    // Unmocked GAS methods at any level still fall back to auto-generated spies
    ss.toast('Loaded');
    sheet?.activate();
    expect(ss.toast).toHaveBeenCalledWith('Loaded');
    expect(sheet?.activate).toHaveBeenCalledTimes(1);
  });
});
```

- **Auto-Proxy Fallback**: When a `mockChain` override returns a plain `DeepPartial` object (or array of partial objects) for a GAS class with methods, any unmocked GAS methods or nested enums automatically fall back to `createMock` spies recursively. Because each returned plain object is wrapped in a transparent `Proxy`, strict reference equality (`===` / `!==`, `Set.delete`, `Array.prototype.filter((x) => x !== target)`, or `expect(result).toBe(rawObj)`) against the original raw object does not hold — compare GAS objects by their ID methods (e.g., `getUniqueId()`, `getId()`, `getSheetId()`), matching real Apps Script semantics, or return a class instance (non-plain objects are not wrapped). Nested `vi.fn()` methods that return chainable GAS classes are wrapped in a lightweight `apply` Proxy so their return values also receive recursive fallback: call history, `mockReturnValue`, and repeated property-access stability (`sheet.getRange === sheet.getRange`) are preserved, though strict reference equality against the original function (`expect(sheet.getRange).toBe(spy)`) differs (assert against `spy` or `sheet.getRange` directly). Note that non-configurable, non-writable data properties (for example, methods on `Object.freeze()` objects) return the original function directly to uphold JavaScript Proxy invariants, so recursive fallback and nested `mockChain` overrides do not apply to their return values.
- **Pure Schema / DTO Safety**: Pure data objects without methods (such as Advanced Service responses like `Drive.Files.list`) are returned as plain objects as-is so omitted optional fields remain `undefined`.
- **`object` / `any` Return Types Limitation**: Methods whose return type in `@types/google-apps-script` is `object` or `any` (for example, `Properties.getProperties()` or `Range.getValue()`) return a plain empty object `{}` by default rather than a chainable Proxy. Automatic method chaining does not apply to these return values; use `mockChain` to provide explicit mock data or behavior when needed.

#### Stateful Mocking with Closures

To share mutable state across multiple GAS calls within a test (e.g., syncing `setName` and `getName`), hold state in a closure variable and return either the GAS proxy or `this` for fluent chaining:

```typescript
import { afterEach, describe, expect, it } from 'vitest';
import { clearMocks, mockChain } from '@ciderjs/vitest-plugin-gas-mock';

describe('Stateful mocking', () => {
  afterEach(() => {
    clearMocks();
  });

  it('syncs setName and getName via closure state', () => {
    let currentName = 'initial-name';

    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.setName',
      (newName: string) => {
        currentName = newName;
        // Return the same GAS proxy level to keep fluent chaining intact
        return SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      },
    );

    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getName',
      () => currentName,
    );

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    sheet.setName('updated-name');
    expect(sheet.getName()).toBe('updated-name');
  });
});
```

### Type Safety

The `mockChain` helper provides strict type inference:

- **Path Validation**: The path string (e.g., `'SpreadsheetApp.getActiveSpreadsheet'`) is validated against GAS types.
- **Callback Arguments**: Arguments in the callback function are automatically typed.
- **Return Type**: The return value is checked against the expected GAS type (supports `DeepPartial` for easier mocking).
- **Overloaded GAS Methods**: Methods with multiple overloads (e.g., `Group.hasUser(email: string)` / `Group.hasUser(user: User)`, `Sheet.getRange(...)`, `UrlFetchApp.fetch(...)`) are supported both directly in `mockChain` and inside `DeepPartial` return objects (up to 10 overloads).
  - For overloaded methods, parameters are merged positionally into a single bivariant signature (e.g., `Sheet.getRange` becomes `(rowOrA1: string | number, col?: number, numRows?: number, numColumns?: number) => DeepPartial<Range>`). This allows writing a callback for any individual overload (such as `hasUser: (email: string) => ...`) while preserving contextual typing for unannotated parameters (such as `(url) => ...` without `TS7006`).
  - _Note on trade-off_: Because overloaded parameters are merged positionally, cross-overload parameter combinations that do not belong to a single overload (for example, `(a1: string, col: number)` on `Sheet.getRange`) are permitted, while invalid per-position types, excess required arguments, and mismatched return types are still rejected. Single-signature methods keep strict contravariant parameter checking.

## API Reference & SemVer Policy

### Package Exports

- `@ciderjs/vitest-plugin-gas-mock`:
  - `mockGas(): Plugin` — Vitest plugin (`name: 'vitest-plugin-gas-mock'`) that prepends the bundled GAS mock setup file to `test.setupFiles` without duplication, ensuring GAS globals are available inside user-defined setup files (unless `sequence.setupFiles` is `'parallel'`).
  - `mockChain(path, value): void` — Type-safe override helper accepting static `DeepPartial` values, dynamic callbacks, or Vitest `MockInstance` spies (`vi.fn()` / `vi.spyOn()`).
  - `clearMocks(): void` — Clears all registered `mockChain` overrides between tests.
  - `type GasRegistry` — Complete type registry of all 64 global GAS services, Advanced Services, and global enums from `@types/google-apps-script`.
  - `type DeepPartial<T>` — Recursive partial utility type preserving function signatures, positional overload merging (up to 10 overloads), `Date`, and `readonly` arrays.
- `@ciderjs/vitest-plugin-gas-mock/setup`:
  - Standalone setup entrypoint that populates `globalThis` with GAS mocks (automatically injected by `mockGas()`, or usable directly in `test.setupFiles`).

### Versioning (`1.x` SemVer)

Starting with `v1.0.0`, this package follows Semantic Versioning (`1.x` stable contract):

- Breaking changes to package `exports` (`.` and `./setup`), exported functions/types, plugin name, or supported runtime/peer ranges (`Node.js ^22.12.0 || >=24.0.0`, `Vitest ^4 || ^5`, `@types/google-apps-script ^2.0.0`, `TypeScript >= 5.4`) require a **major** version bump.
- Backward-compatible features and new upstream GAS services are released in **minor** versions; bug fixes and internal improvements are released in **patch** versions.
- Removal of retired upstream services dropped by `@types/google-apps-script` may occur in minor/patch updates as needed to preserve upstream typecheck compatibility.

## How it works

The plugin performs the following steps:

1. **Analyze**: Parses GAS type definitions to build a map of classes, methods, and return types.
2. **Generate**: Creates a runtime map that identifies which methods are "chainable" (i.e., return another GAS class).
3. **Inject**: Uses a Proxy-based factory to create spies (`vi.fn()`) that automatically return new proxies for chainable methods.

## Scripts

- `pnpm generate`: Refreshes the internal GAS API map (runs automatically before build/test).
- `pnpm build`: Builds the plugin.
- `pnpm test`: Runs integration and unit tests.

## License

MIT
