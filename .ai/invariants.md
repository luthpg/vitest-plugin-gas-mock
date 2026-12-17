# Invariants（破壊厳禁の不変条件）

## 1. Public API & SemVer 契約

- [`package.json`](../package.json) の `exports`（`.` および `./setup`）と公開関数（`mockGas`, `mockChain`, `clearMocks`）のシグネチャを破壊的に変更しない。
- `mockChain` は静的値・動的コールバック・Vitest `MockInstance<any>` の 3 形式すべてを受け入れ続け、通常のコールバック型推論と `DeepPartial` 戻り値型チェックを壊さない。
- 破壊的変更が必要な場合は、ユーザー合意・メジャーバージョン計画・移行手順の明文化を先に行う。

## 2. パッケージング・型整合性

- `package.json` の `exports` 各エントリは必ず `"types"` を先頭に配置し、`"import"` / `"require"` を後続に置く。
- `dist/index.mjs` および `dist/index.cjs` に `vitest` へのランタイム import を増やさない（型は必ず `import type` を使用）。
- `src/` 内で非標準パスエイリアス（`@/*` 等）を使わず、相対パスで自己完結させる。
- [`build.config.ts`](../build.config.ts) の `build:done` フックにより `dist/runtime/map.json` が必ず生成・同梱される状態を維持する。
- [`src/runtime/types.ts`](../src/runtime/types.ts) の先頭 `/// <reference types="google-apps-script" />` を維持し、TypeScript 7 および `vitest --typecheck` 下で `GoogleAppsScript` 名前空間が解決できるようにする。
- `typescript@7` と `unbuild` (`rollup-plugin-dts`) の組み合わせを維持する間は `devDependencies` に `@typescript/typescript6` を保持する。

## 3. Tarball クリーン性（公開物汚染禁止）

- [`package.json`](../package.json) の `"files": ["dist"]` を SSoT として維持する。
- `AGENTS.md`, `.ai/`, `.agents/`, `.agent/`, `scripts/`, `tests/`, `generator/`, `.docs/` が `npm pack --dry-run` の出力に一切含まれないこと。

## 4. グローバル汚染防止・安全性

- [`src/setup.ts`](../src/setup.ts) の `blacklist`（`Date`, `Math`, `JSON`, `Object`, `Promise`, `console` 等の標準組み込みオブジェクト）を削除しない。
- `globalThis` への展開時は `!(name in globalThis)` チェックを維持し、既存のグローバル定義を上書きしない。

## 5. CI/CD・リリース整合性

- PR / `main` push 検証（[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)）は Node.js 24.x / 26.x で実行し、`actions/checkout` に `fetch-depth: 0` を設定した上で `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm check:knowledge`, `pnpm check:doc-sync -- --base ... --ci` を通過させる。
- リリースワークフロー（[`.github/workflows/publish.yml`](../.github/workflows/publish.yml)）は Node.js 24.x で実行し、タグ名と `package.json` `version` の一致確認、`npm publish --provenance --access public`、最小権限（`contents: read`, `id-token: write`）を維持する。
