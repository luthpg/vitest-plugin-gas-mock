# AI Knowledge Base (`.ai/`)

`@ciderjs/vitest-plugin-gas-mock` 開発における AI エージェント向け実践ナレッジベース。

## 4 層の役割分担

| 層       | 配置場所                              | 役割                                                                     | 読み込みタイミング           |
| -------- | ------------------------------------- | ------------------------------------------------------------------------ | ---------------------------- |
| Tier 0   | [`AGENTS.md`](../AGENTS.md)           | 絶対不変原則・主要コマンド・構成サマリー・ルーティング起点（100 行以内） | 常時ロード                   |
| Tier 1   | `.ai/`                                | 設計・不変条件・API 契約・パターン・Pitfalls（各 200 行以内目安）        | タスク種別に応じオンデマンド |
| Tier 1.5 | `.agents/skills/`, `.agent/skills/`   | PR/Git・リリース・コミット等の定型手順書                                 | 該当作業時のみ               |
| Tier 2   | [`README.md`](../README.md), `.docs/` | 利用者・メンテナー向け正規ドキュメント                                   | 必要セクションのみ部分参照   |

## SSoT 優先順位（矛盾発生時）

1. ユーザーの明示決定
2. 公開済み SemVer 契約（[`package.json`](../package.json) `exports`・公開型定義）
3. 現行プロダクション実装（`src/`, `generator/`）
4. [`README.md`](../README.md) 最新仕様
5. Git 履歴・Issue/PR
6. `.ai/` 既存記述

## ディレクトリ構成

- [`architecture.md`](./architecture.md): モジュール境界・生成パイプライン・ビルド出力構成
- [`invariants.md`](./invariants.md): Public API・梱包・型整合・Tarball クリーン性・CI/CD の不変条件
- [`api-contract.md`](./api-contract.md): 公開エントリポイント・関数/型契約・非推奨ポリシー
- [`patterns.md`](./patterns.md): 内部実装パターン（Proxy ファクトリ・型推論・マップ生成）
- [`decisions.md`](./decisions.md): 主要設計判断（ADR 要約）
- [`testing.md`](./testing.md): Unit テスト・型テスト・梱包検証のルール
- [`pitfalls.md`](./pitfalls.md): ドメイン別 Pitfalls 一覧とキーワード逆引き索引
- `workflows/`: [`context-selection.md`](./workflows/context-selection.md), [`doc-sync.md`](./workflows/doc-sync.md), [`knowledge-feedback.md`](./workflows/knowledge-feedback.md)
- `pitfalls/`: ドメイン別の失敗パターンと回避策

## 記録すべきもの / 禁止するもの

- **記録すべき**: 再発し得る型・梱包・Vitest 互換・GAS 解析の落とし穴、破壊厳禁の不変条件、設計判断の理由。
- **記録禁止**: 一過性のデバッグログ、機密情報（トークン・認証情報）、`file:///` 絶対パス、`README.md` の丸写し。

## 機械検証コマンド

```bash
pnpm check:knowledge
pnpm check:doc-sync
pnpm pack:check
```
