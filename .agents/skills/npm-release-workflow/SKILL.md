---

name: npm-release-workflow
description: Pre-release verification, tarball hygiene check, and tag-based npm publish procedure for @ciderjs/vitest-plugin-gas-mock.
---

# npm Release Workflow

## 1. リリース前チェックリスト

1. `package.json` の `version` と `peerDependencies`（`vitest` 範囲）を確認する。
2. `README.md` と [`.ai/api-contract.md`](../../../.ai/api-contract.md) が最新 API と一致していることを確認する。
3. 全検証を実行する：

   ```powershell
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   pnpm check:knowledge
   pnpm check:doc-sync -- --base origin/main --ci
   ```
4. `dist/` の型定義（`dist/index.d.ts`, `dist/index.d.mts`, `dist/index.d.cts`）とランタイム出力（`dist/index.mjs`, `dist/index.cjs` に不要な `vitest` import がないこと、`dist/runtime/map.json` が含まれること）を確認する。
5. Tarball クリーン性を実測確認する：

   ```powershell
   pnpm pack:check
   ```

   - `dist/` と `package.json` / `README.md` / `LICENSE` のみが含まれ、`.ai/`, `.agents/`, `.agent/`, `AGENTS.md`, `scripts/`, `tests/`, `generator/`, `.docs/` が混入していないこと。

## 2. タグ公開（[`.github/workflows/publish.yml`](../../../.github/workflows/publish.yml)）

- タグを push する前に、作成するタグ名から先頭の `v` を除いた値と `package.json` の `version` が完全一致することを必ず確認する（一致しない場合はタグを push しない）。`publish.yml` でも公開前に一致検証を行う。
- `main` マージ後、`v<semver>` タグ（例: `v0.2.1`）を push すると GitHub Actions が自動でバージョン照合・`pnpm run all-checks`・`npm publish --provenance --access public` を実行する。
- ローカルからの手動 `npm publish` は原則行わない。
