---

name: pr-and-git-workflow
description: Branching, Conventional Commits, PR creation, and review response workflow for @ciderjs/vitest-plugin-gas-mock.
---

# PR & Git Workflow

## 1. ブランチ運用

- `main` への直接コミット・プッシュは禁止。
- 必ず最新 `origin/main` からトピックブランチを切る：
  - `feat/<short-topic>`
  - `fix/<short-topic>`
  - `chore/<short-topic>`
  - `docs/<short-topic>`

## 2. コミット規約（Conventional Commits）

- 形式: `<type>(<optional-scope>): <summary>`
  - 例: `fix(types): support Vitest 5 MockInstance and fix DeepPartial`
  - 例: `chore(ai): bootstrap AI knowledge base and doc-sync gates`
- Windows PowerShell 環境では git コマンドを連結せず 1 コマンドずつ実行する（既存 [`.agent/skills/commit-msg/SKILL.md`](../../../.agent/skills/commit-msg/SKILL.md) も参照）。

## 3. コミット前・プッシュ前ゲート

以下をすべて通過させてからコミット・プッシュする（コミット前は未コミット変更も含む `--strict` で必須文書の不足を解消し、コミット後・プッシュ前は PR CI と同じ範囲を `--ci` で最終確認する）：

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:knowledge
pnpm check:doc-sync -- --base origin/main --strict
# コミット後・プッシュ前（CI 同一範囲）
pnpm check:doc-sync -- --base origin/main --ci
```

## 4. PR・レビュー対応ルール

- PR 本文に「変更概要」「検証結果」「破壊的変更の有無」を明記する。
- 外部レビュー指摘を受けたら、まず実コードと不変条件（[`.ai/invariants.md`](../../../.ai/invariants.md)）を照合し、修正方針を提示・合意してから対応する。
- レビューコメントへの対応後は、何を変更したかを明示して返信する。
