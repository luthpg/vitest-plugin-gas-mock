# Invariants（破壊厳禁の不変条件）

## 1. Public API & SemVer 契約（`v1.0.0` 凍結）

- `v1.0.0` で凍結された [`package.json`](../package.json) の `exports`（`.` および `./setup`）、公開関数（`mockGas`, `mockChain`, `clearMocks`）、公開型（`GasRegistry`, `DeepPartial`）、プラグイン名（`'vitest-plugin-gas-mock'`）、および動作要件（`engines.node: "^22.12.0 || >=24.0.0"`、`peerDependencies.vitest: "^4 || ^5"`、`peerDependencies["@types/google-apps-script"]: "^2.0.0"`、`TypeScript >= 5.4`）を `1.x` 帯で破壊的に変更しない。
- `mockChain` は静的値・動的コールバック・Vitest `MockInstance<any>` の 3 形式および `DeepPartial` 戻り値への再帰 Auto-Proxy Fallback（純粋 Schema/DTO 非干渉・固定データプロパティの Proxy 不変条件保護を含む）を維持し、単一シグネチャの反変チェック・オーバーロード GAS メソッド（最大 10 シグネチャ）の文脈型推論・不正パス拒否を壊さない。
- 破壊的変更が必要な場合は、ユーザー合意・次期メジャーバージョン（`2.0.0`）計画・移行手順の明文化を先に行う。

## 2. パッケージング・型整合性

- `package.json` の `exports` 各エントリは `import` / `require` ごとに `"types"`（`.d.mts` / `.d.cts`）を先頭に配置し、`"default"` を後続に置く（[`tsdown.config.ts`](../tsdown.config.ts) の `publint: true` でビルド時に検証）。
- `dist/index.mjs` および `dist/index.cjs` に `vitest` へのランタイム import を増やさない（型は必ず `import type` を使用）。
- `src/` 内で非標準パスエイリアス（`@/*` 等）を使わず、相対パスで自己完結させる。
- [`tsdown.config.ts`](../tsdown.config.ts) により `dist/runtime/map.json` の外部化・コピーおよび `dist/index.{mjs,cjs}` と `dist/setup.{mjs,cjs}` 間の `overrideRegistry` 共有チャンクが維持されること。
- [`tsdown.config.ts`](../tsdown.config.ts) により `dist/index.{d.ts,d.mts,d.cts}` および `dist/setup.{d.ts,d.mts,d.cts}` が `typescript@7.1+` ネイティブ（`tsgo` バックエンド）で生成されること。
- [`src/runtime/types.ts`](../src/runtime/types.ts) の先頭 `/// <reference types="google-apps-script" />` を維持し、TypeScript 7 および `vitest --typecheck` 下で `GoogleAppsScript` 名前空間が解決できるようにする。

## 3. Tarball クリーン性（公開物汚染禁止）

- [`package.json`](../package.json) の `"files": ["dist"]` を SSoT として維持する。
- `AGENTS.md`, `.ai/`, `.agents/`, `scripts/`, `tests/`, `generator/`, `.docs/` が `npm pack --dry-run` の出力に一切含まれないこと。

## 4. グローバル汚染防止・安全性

- [`src/setup.ts`](../src/setup.ts) の `blacklist`（`Date`, `Math`, `JSON`, `Object`, `Promise`, `console` 等の標準組み込みオブジェクト）を削除しない。
- `globalThis` への展開時は `!(name in globalThis)` チェックを維持し、既存のグローバル定義を上書きしない。

## 5. CI/CD・リリース整合性

- PR / `main` push 検証（[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)）は Node.js 22.x / 24.x / 26.x（`engines.node: "^22.12.0 || >=24.0.0"`）で実行し、`actions/checkout` に `fetch-depth: 0` を設定した上で `pnpm run ci`（`lint` / `typecheck` / `test` / `build`）、ビルド成果物（`dist/index.{mjs,cjs}`・`dist/setup.{mjs,cjs}`）の Node 直接ロードスモークテスト、tarball クリーン性・必須ファイル存在検証・pack 後型解決スモークテスト（Node.js 24）、Vitest 4 互換検証、`pnpm check:knowledge`、`pnpm check:doc-sync -- --base ... --ci` を通過させる。
- リリースワークフロー（[`.github/workflows/publish.yml`](../.github/workflows/publish.yml)）は Node.js 24.x で実行し、`workflow_dispatch` はデフォルト `dry_run: true`（本番公開は `v<version>` タグ ref のみ許可）、タグ名と `package.json` `version` の一致確認、tarball 必須ファイル・クリーン性検証、`npm publish --provenance --access public --ignore-scripts`（プレリリースは `--tag next`）、最小権限（`contents: read`, `id-token: write`）を維持する。
- GitHub Actions の外部アクション参照は `gh actions-lock`（[`.github/workflows/actions.lock`](../.github/workflows/actions.lock)）でコミット SHA にピン留めする。
