# Context Selection Workflow（オンデマンド 2 段階ロード）

## 原則

1. タスク着手時に、以下のマトリクスから **該当する最小限の `.ai/` ファイルのみ** を読み込む（全ファイル一括読み込み禁止）。
2. 応答の冒頭で「**【タスク種別】〇〇（参照: `.ai/...`）**」を必ず宣言する。
3. Tier 2（[`README.md`](../../README.md) や `.docs/`）は必要なセクションのみ部分参照する。

## タスク種別マトリクス

| タスク種別                      | 最初に読む `.ai/` ファイル                                                                                                                                              | 補助参照                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 新機能・Public API 追加/変更    | [`api-contract.md`](../api-contract.md), [`architecture.md`](../architecture.md), [`invariants.md`](../invariants.md)                                                   | [`pitfalls/public-api-semver.md`](../pitfalls/public-api-semver.md)                                  |
| 内部実装・リファクタリング      | [`architecture.md`](../architecture.md), [`patterns.md`](../patterns.md), [`invariants.md`](../invariants.md)                                                           | [`decisions.md`](../decisions.md)                                                                    |
| ビルド・梱包・型定義・`exports` | [`invariants.md`](../invariants.md), [`pitfalls/packaging-and-types.md`](../pitfalls/packaging-and-types.md)                                                            | [`decisions.md`](../decisions.md)                                                                    |
| テスト・型テスト・互換性検証    | [`testing.md`](../testing.md), [`pitfalls/testing-and-runtime.md`](../pitfalls/testing-and-runtime.md)                                                                  | [`api-contract.md`](../api-contract.md)                                                              |
| CI/CD・リリース・公開           | [`invariants.md`](../invariants.md), [`pitfalls/workflow-ci.md`](../pitfalls/workflow-ci.md)                                                                            | [`.agents/skills/npm-release-workflow/SKILL.md`](../../.agents/skills/npm-release-workflow/SKILL.md) |
| 外部レビュー指摘対応            | [`invariants.md`](../invariants.md), [`pitfalls/review-and-guardrails.md`](../pitfalls/review-and-guardrails.md)                                                        | 該当ドメインの `pitfalls/*.md`                                                                       |
| Git・PR・シェル操作             | [`.agents/skills/pr-and-git-workflow/SKILL.md`](../../.agents/skills/pr-and-git-workflow/SKILL.md), [`pitfalls/environment-shell.md`](../pitfalls/environment-shell.md) | -                                                                                                    |
| ドキュメント・設定更新          | [`pitfalls/config-and-docs.md`](../pitfalls/config-and-docs.md), [`doc-sync.md`](./doc-sync.md)                                                                         | [`README.md`](../../README.md)                                                                       |
