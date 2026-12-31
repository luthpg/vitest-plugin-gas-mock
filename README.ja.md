# @ciderjs/vitest-plugin-gas-mock

[English](README.md) | [日本語](README.ja.md) | [ドキュメント](https://ciderlabs.link/docs/vitest-plugin-gas-mock/)

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![npm version](https://img.shields.io/npm/v/@ciderjs/vitest-plugin-gas-mock.svg)](https://www.npmjs.com/package/@ciderjs/vitest-plugin-gas-mock)
[![NPM Downloads](https://img.shields.io/npm/dw/@ciderjs/vitest-plugin-gas-mock)](https://www.npmjs.com/package/@ciderjs/vitest-plugin-gas-mock)
[![GitHub issues](https://img.shields.io/github/issues/luthpg/vitest-plugin-gas-mock.svg)](https://github.com/luthpg/vitest-plugin-gas-mock/issues)

Google Apps Script (GAS) 環境を Vitest 上で自動的にモックするプラグインです。

## 主な機能

- **自動モック生成**: 公式の `@types/google-apps-script` 型定義をもとに GAS クラス・メソッドのモックを自動生成します。
- **Enum サポート**: `SpreadsheetApp.BorderStyle.SOLID` などの GAS Enum に対応しています。
- **メソッドチェーン対応**: `SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sheet1')` のような流暢な API チェーンを自動でモックします。
- **グローバル自動注入**: テスト実行時のグローバルスコープへ GAS サービスを自動展開します。
- **`mockChain` ヘルパー**: ドット区切りのパス指定で複雑なメソッドチェーンの戻り値を型安全にオーバーライドできます。

## インストール

```bash
pnpm add -D @ciderjs/vitest-plugin-gas-mock @types/google-apps-script
```

> **動作要件**: Node.js `^22.12.0 || >=24.0.0`、Vitest `^4 || ^5`、`@types/google-apps-script` `^2.0.0`（公開型 `GasRegistry` / `mockChain` の解決に必須の peer dependency）、TypeScript `>= 5.4`（`mockChain` で組み込みの `NoInfer` を使用）。

## セットアップ

`vitest.config.ts` にプラグインを追加します。

```typescript
import { defineConfig } from 'vitest/config';
import { mockGas } from '@ciderjs/vitest-plugin-gas-mock';

export default defineConfig({
  plugins: [mockGas()],
  test: {
    globals: true, // グローバル注入に必要
  },
});
```

> **移行ノート (`v0.5.0+` / `v1.0.0`)**: `v0.5.0` 以降、`mockGas()` が返す内部プラグイン名 `name` は `'vitest-plugin-gas-mock'` に変更されました（旧 `'vite-plugin-gasmock'`）。通常の `plugins: [mockGas()]` の利用には影響ありませんが、`plugin.name` を直接参照している設定がある場合は更新してください。

## 使い方

### 基本的な使い方

設定すると、`SpreadsheetApp` や `DriveApp` などの GAS サービスがテスト内でグローバルに利用可能になります。

```typescript
import { it, expect } from 'vitest';

it('SpreadsheetApp をモックできる', () => {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  expect(ss).toBeDefined();

  const sheet = ss.getSheetByName('MySheet');
  expect(sheet).toBeDefined();
});
```

### `mockChain` による戻り値のオーバーライド

特定のメソッド呼び出しパスに対して任意の戻り値を設定できます。

```typescript
import { it, expect } from 'vitest';
import { mockChain } from '@ciderjs/vitest-plugin-gas-mock';

it('チェーン先の戻り値を指定できる', () => {
  const mockValue = 'Hello from mock';

  mockChain('SpreadsheetApp.getActiveSpreadsheet.getName', mockValue);

  const name = SpreadsheetApp.getActiveSpreadsheet().getName();
  expect(name).toBe(mockValue);
});
```

### 引数に応じた動的な戻り値

`mockChain` にコールバック関数を渡すことで、呼び出し引数に応じた戻り値を返せます。

```typescript
mockChain('SpreadsheetApp.getActiveSpreadsheet.getSheetByName', (name) => {
  if (name === 'Missing') {
    return null;
  }
  // 部分オブジェクト (DeepPartial) を返せるため、
  // activate や copy など未利用メソッドの実装は不要です
  return {
    getName: () => name,
  };
});
```

### 応用: 親引数の引き継ぎとステートフルモック

#### 親メソッドの引数を子チェーンへ引き継ぐ（Auto-Proxy Fallback）

`openById(id)` → `getSheetByName(sheetName)` → `getRange(a1)` → `getValue()` のように子メソッドの戻り値が親メソッドの引数に依存する場合は、クロージャを使ったネスト `DeepPartial` コールバックを利用します。

```typescript
import { afterEach, describe, expect, it } from 'vitest';
import { clearMocks, mockChain } from '@ciderjs/vitest-plugin-gas-mock';

describe('多層チェーンモック', () => {
  afterEach(() => {
    clearMocks();
  });

  it('親引数を引き継ぎつつ未指定メソッドは自動フォールバックする', () => {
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

    // 未指定の GAS メソッドは自動でスパイにフォールバックされる
    ss.toast('Loaded');
    sheet?.activate();
    expect(ss.toast).toHaveBeenCalledWith('Loaded');
    expect(sheet?.activate).toHaveBeenCalledTimes(1);
  });
});
```

- **Auto-Proxy Fallback**: メソッドを持つ GAS クラスを返すオーバーライドがプレーンオブジェクト（またはその配列）を返した場合、未指定の GAS メソッドやネスト Enum は再帰的に `createMock` スパイへフォールバックされます。返却されたプレーンオブジェクトは透過 Proxy でラップされるため、元の生オブジェクトとの厳密な参照比較（`===` 等）は一致しません。実 GAS 同様に `getId()` 等の ID メソッドで比較するか、ラップ対象外のクラスインスタンスを返してください。
- **純粋 Schema / DTO 保護**: メソッドを持たないデータオブジェクト（`Drive.Files.list` の応答など）はそのままプレーンオブジェクトとして返され、省略した任意プロパティは `undefined` を維持します。
- **`object` / `any` 戻り値の自動チェーン制約**: `@types/google-apps-script` 上で戻り値型が `object` または `any` と定義されているメソッド（例: `Properties.getProperties()`, `Range.getValue()`）はデフォルトで空のプレーンオブジェクト `{}` を返し、自動メソッドチェーンの対象になりません。必要な場合は `mockChain` で明示的に戻り値を設定してください。

### 型安全性

- **パス検証**: ドット区切りのパス文字列は `GasRegistry` に対して型チェックされます。
- **コールバック引数・戻り値推論**: 引数型と戻り値型（`DeepPartial` 対応）が自動推論されます。
- **オーバーロード対応**: `Group.hasUser` や `Sheet.getRange`、`UrlFetchApp.fetch` のような複数オーバーロードを持つメソッドにも対応しています（最大 10 オーバーロード）。

## API リファレンス & SemVer ポリシー

### パッケージエクスポート

- `@ciderjs/vitest-plugin-gas-mock`:
  - `mockGas(): Plugin` — 同梱の GAS モックセットアップファイルを `test.setupFiles` の先頭へ重複なく配置する Vitest プラグイン（`name: 'vitest-plugin-gas-mock'`）。利用者自身の setup ファイル内でも GAS グローバルを利用できます（`sequence.setupFiles` に `'parallel'` を指定しない場合）。
  - `mockChain(path, value): void` — 静的 `DeepPartial` 値・動的コールバック・Vitest `MockInstance`（`vi.fn()` / `vi.spyOn()`）を受け入れる型安全なオーバーライドヘルパー。
  - `clearMocks(): void` — テスト間で `mockChain` のオーバーライドをすべてリセットします。
  - `type GasRegistry` — `@types/google-apps-script` の全 64 グローバルサービス・Advanced Services・グローバル Enum を網羅する型レジストリ。
  - `type DeepPartial<T>` — 関数シグネチャ・位置別オーバーロードマージ・`Date`・`readonly` 配列を保持する再帰的 Partial ユーティリティ型。
- `@ciderjs/vitest-plugin-gas-mock/setup`:
  - `globalThis` へ GAS モックを展開するスタンドアロンセットアップエントリポイント（`mockGas()` により自動登録されます）。

### バージョニング (`1.x` SemVer)

`v1.0.0` 以降、セマンティックバージョニング（`1.x` 安定版契約）に従います。

- `exports`（`.` / `./setup`）、公開関数・公開型、プラグイン名、サポート要件（`Node.js ^22.12.0 || >=24.0.0`, `Vitest ^4 || ^5`, `@types/google-apps-script ^2.0.0`, `TypeScript >= 5.4`）に対する破壊的変更は **メジャー** バージョンアップとします。
- 後方互換のある機能追加や新規 GAS サービス追従は **マイナー**、バグ修正・内部改善は **パッチ** とします。

## ライセンス

MIT
