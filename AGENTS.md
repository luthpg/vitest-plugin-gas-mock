# Project Rules & System Instructions

## 0. Core Guardrails（絶対不変原則）

- **`main` 直接コミット・プッシュ禁止**: 必ず最新 `origin/main` からトピックブランチを切り、PR 経由でマージする。
- **提案と合意の分離（先走り実装禁止）**: 調査・相談指示、方針変更（replan）、公開 API の破壊的変更、外部レビュー指摘対応時は、分析と方針案の提示のみで停止し、ユーザーの明示承認後に着手する。
- **Public API & SemVer 保護**: `package.json` の `exports`・公開関数シグネチャ（`mockGas`, `mockChain`, `clearMocks`）・公開型（`GasRegistry`, `DeepPartial`）・`./setup` 契約の破壊的変更は、明示合意と移行ガイドなしに行わない。
- **テスト失敗時の実装独断改変禁止**: まずテスト側・仕様契約を確認し、実装修正が必要な場合は事象・原因・修正案を報告して合意を得る。
- **Tarball クリーン性（公開物汚染禁止）**: `.ai/`, `.agents/`, `.agent/`, `AGENTS.md`, `scripts/`, `tests/`, `generator/`, `.docs/` が npm 公開物に含まれないよう `package.json` の `"files": ["dist"]` ホワイトリストを維持する。
- **Single Source of Truth & KISS**: 冗長な互換ラッパーや二重実装を禁止し、公開境界を `package.json` `exports` と `src/index.ts` / `src/setup.ts` に一本化する。
- **機密ファイル閲覧・編集禁止**: `.env` / `.env.*` / `.npmrc`（トークン記載時）はツールで閲覧・編集しない。
- **コミット前ゲート**: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm check:knowledge`, `pnpm check:doc-sync -- --base origin/main --strict`（コミット後・プッシュ前は `--ci`）を必ず通過させる。

## 1. Environment & Verification Commands

- **Package Manager / Runtime**: `pnpm@10.28.2` / Node.js 24+ / 26+（Vitest `^4 || ^5`, TypeScript 7 + `@typescript/typescript6`）。
- **主要コマンド**:
  - `pnpm generate`: `@types/google-apps-script` を解析し `generated/map.json` を生成
  - `pnpm lint` / `pnpm check`: Biome によるリント・フォーマット確認 / 自動修正
  - `pnpm typecheck`: `tsc --noEmit` による型チェック
  - `pnpm test`: `pnpm generate && vitest --typecheck --run && vitest run --coverage`
  - `pnpm build`: `pnpm generate && unbuild -c`（ESM/CJS/`.d.ts` 生成 + `dist/runtime/map.json` コピー）
  - `pnpm pack:check`: `npm pack --dry-run` による公開 tarball 内容確認
  - `pnpm check:knowledge`: ナレッジ参照リンク整合性の機械検証
  - `pnpm check:doc-sync`: ソース変更とドキュメント同期漏れの機械検証

## 2. Package Structure

```text
src/
  index.ts            # Public API エントリ (mockGas, mockChain, clearMocks)
  plugin.ts           # Vitest プラグイン本体 (mockGas)
  setup.ts            # ./setup エントリ (globalThis への GAS モック展開)
  runtime/            # factory.ts, helpers.ts, loader.ts, types.ts
generator/            # ts-morph による @types/google-apps-script 解析・map.json 生成
tests/                # 単体・統合・型テスト (*.test.ts, *.test-d.ts)
scripts/knowledge/    # ゼロ依存のナレッジ整合性・Doc-Sync 検証スクリプト (.mjs)
.ai/                  # オンデマンド読み込み用 AI ナレッジベース
.agents/skills/       # 定型作業スキル (PR/Git, npm リリース)
.agent/skills/        # 既存コミットメッセージ生成スキル (commit-msg)
```

## 3. Context Selection & Skills（オンデマンド読み込み）

- **タスク着手時**: 必ず [`.ai/workflows/context-selection.md`](./.ai/workflows/context-selection.md) で該当タスク種別の最小限の `.ai/` ファイルのみを参照し、応答冒頭で「**【タスク種別】〇〇（参照: `.ai/...`）**」を宣言する。
- **知見還元（Human-in-the-Loop）**: 普遍的知見を得たら独断で書かず、[`.ai/workflows/knowledge-feedback.md`](./.ai/workflows/knowledge-feedback.md) に従い草案提示・合意後に `.ai/pitfalls/` へ追記する。
- **専門スキル**:
  - PR・ブランチ・コミット運用: [`.agents/skills/pr-and-git-workflow/SKILL.md`](./.agents/skills/pr-and-git-workflow/SKILL.md)
  - npm パッケージ公開・リリース前検証: [`.agents/skills/npm-release-workflow/SKILL.md`](./.agents/skills/npm-release-workflow/SKILL.md)
  - ステージ済み変更からのコミット作成: [`.agent/skills/commit-msg/SKILL.md`](./.agent/skills/commit-msg/SKILL.md)

## 4. `AGENTS.md` 編集指針（トークン効率・SSoT 維持）

1. **行数上限（100 行以内）**: 常時ロードされるため肥大化を防ぐ。
2. **記載範囲の限定**: 全タスク共通の絶対禁止事項・主要コマンド・構成サマリー・ルーティング起点のみ。
3. **二重記載禁止**: API 契約・梱包規約・障害事例は `.ai/` または `.agents/skills/` へ分離し 1 行リンクのみ置く。
4. **編集後検証**: 編集後は必ず `pnpm check:knowledge` でリンク整合性を検証する。
