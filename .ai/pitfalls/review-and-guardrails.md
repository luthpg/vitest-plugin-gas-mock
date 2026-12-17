# Pitfalls: Review & Guardrails

### 外部レビュー指摘の盲従による不整合

- **NG**: 外部レビューや利用者コメントを実コード確認なしにそのまま適用する。
- **OK**: まず実コード・現行 `package.json`・`dist/` の実態を確認し、分析と修正案を提示して合意後に着手する。
- **理由**: 指摘が旧バージョン（例: v0.2.0）時点のものであり、すでに一部対応済み・前提変化しているケースがあるため。
- **参照**: [`AGENTS.md`](../../AGENTS.md)

### `as unknown as` の乱用・型エラーの握りつぶし

- **NG**: 型エラー回避のために `as unknown as` や無根拠な `any` を `src/runtime/helpers.ts` / `types.ts` に増やす。
- **OK**: 条件型・`import type`・正確なインターフェース制約（例: `MockInstance<any>`）で型安全に解決する。やむを得ず `any` を使う場合は理由コメントと型テストを併記する。
- **理由**: ライブラリ利用側の型チェック・補完を破壊し、テスト偽陽性を生むため。
- **参照**: [`src/runtime/helpers.ts`](../../src/runtime/helpers.ts), [`tests/runtime/types.test-d.ts`](../../tests/runtime/types.test-d.ts)

### 冗長な互換ラッパーや二重実装の放置

- **NG**: 既存実装を温存したまま別名のラッパー関数を並立させる。
- **OK**: 公開境界を [`src/index.ts`](../../src/index.ts) と [`package.json`](../../package.json) `exports` に一本化し、KISS を保つ。
- **理由**: メンテナンス対象が倍増し、ドキュメントと型定義の乖離を招くため。
- **参照**: [`src/index.ts`](../../src/index.ts)
