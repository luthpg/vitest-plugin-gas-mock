# Architecture

## パッケージ概要

`@ciderjs/vitest-plugin-gas-mock` は、`@types/google-apps-script` から GAS のクラス・メソッド・Enum マップを事前生成し、Vitest テスト実行時に `globalThis` へ Proxy ベースのモックを自動注入する Vitest プラグイン。

## モジュール境界

```text
generator/
  index.ts        # CLI エントリ (generateGasMap 呼び出し)
  analyzer.ts     # ts-morph で @types/google-apps-script を解析し generated/map.json を出力

src/
  index.ts        # 公開エントリ "." (mockGas, mockChain, clearMocks, GasRegistry, DeepPartial)
  plugin.ts       # Vitest Plugin: config.test.setupFiles に dist/setup を自動追加
  setup.ts        # 公開エントリ "./setup": classMap 全キーおよび FQN 衝突グローバル (例: Browser) を globalThis へ展開
  runtime/
    loader.ts     # generated/map.json (ビルド後は ./map.json) を import し classMap として公開
    factory.ts    # Proxy ベースの再帰モック生成 (createMock, resolveReturnValue, Auto-Proxy Fallback)
    helpers.ts    # overrideRegistry 管理 (mockChain, getOverride, clearMocks)
    types.ts      # Get<T, P>, GasRegistry, DeepPartial<T> 型ユーティリティ
```

## 依存関係方針

- **ランタイム依存 (`dependencies`)**: ゼロ（Node.js 標準モジュール `node:path`, `node:url` と `peerDependencies` の `vitest` のみ）。
- **Peer 依存 (`peerDependencies`)**: `vitest: "^4 || ^5"`, `@types/google-apps-script: "^2.0.0"`。
- **型インポート徹底**: `src/runtime/helpers.ts` の `MockInstance` や `src/plugin.ts` の `Plugin` は必ず `import type` を使い、`dist/index.{mjs,cjs}` に `vitest` ランタイム依存を混入させない。

## ビルド・生成パイプライン

1. **マップ生成 (`pnpm generate`)**:
   - `jiti ./generator/index.ts` が `node_modules/@types/google-apps-script/**/*.d.ts` を解析し、`generated/map.json` を生成する。
2. **バンドル (`tsdown` / [`tsdown.config.ts`](../tsdown.config.ts))**:
   - エントリ: `src/index.ts`, `src/setup.ts`（両エントリ間で `helpers.ts` の `overrideRegistry` を共有チャンク化）
   - 出力形式: ESM (`.mjs`), CJS (`.cjs`), 型定義 (`.d.mts`, `.d.cts`, 互換 `.d.ts` — `typescript@7.1+` ネイティブ `tsgo` バックエンド)
   - 外部化: `vitest` と `./runtime/map.json` を `deps.neverBundle` に指定し、`external-map-json` プラグインで `../../generated/map.json` → `./runtime/map.json` に書き換える。
   - `copy` オプション: `generated/map.json` を `dist/runtime/map.json` へコピーする。

## 対応ランタイム

- Node.js（Vitest テストランナー実行環境、ESM / CJS 両対応）。
- テスト実行時の `globalThis` に GAS グローバルサービスを展開するため、`vitest.config.ts` で `test.globals: true` または setupFiles 実行環境を前提とする。
