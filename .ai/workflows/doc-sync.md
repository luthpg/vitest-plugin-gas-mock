# Doc-Sync Gate Workflow

コード変更とドキュメント・ナレッジの乖離を防ぐための 4 ステップ手順。

## 4 ステップ

1. **変更差分の検知**: コミット前に `pnpm check:doc-sync`（PR 時は `-- --base origin/main --ci`）を実行する。
2. **影響範囲の照合**: 以下の横断整合性マトリクスに基づき、同期が必要なドキュメントを特定する。
3. **最小差分の同期更新**: 事実ベースで該当セクションのみ更新し、重複記載を避ける。
4. **リンク・ゲート再検証**: `pnpm check:knowledge` と `pnpm check:doc-sync` を再実行してパスを確認する。

## 横断整合性マトリクス

| 変更対象                                                                                                          | 重要度                  | 同期先ドキュメント                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`, `src/plugin.ts`, `src/setup.ts`, `src/runtime/helpers.ts`, `src/runtime/types.ts`, `package.json` | `REQUIRED`              | [`README.md`](../../README.md), [`.ai/api-contract.md`](../api-contract.md), [`.ai/invariants.md`](../invariants.md) |
| `src/**`, `generator/**`                                                                                          | `RECOMMENDED`           | [`.ai/architecture.md`](../architecture.md)                                                                          |
| `tsconfig*.json`, `build.config.ts`, `vitest.config.ts`, `biome.json`                                             | `REQUIRED`              | [`.ai/invariants.md`](../invariants.md), [`.ai/pitfalls/packaging-and-types.md`](../pitfalls/packaging-and-types.md) |
| `tests/**`                                                                                                        | `CHECK_IF_SPEC_CHANGED` | [`.ai/testing.md`](../testing.md)                                                                                    |
| `.github/workflows/*.yml`                                                                                         | `REQUIRED`              | [`.ai/pitfalls/workflow-ci.md`](../pitfalls/workflow-ci.md)                                                          |
