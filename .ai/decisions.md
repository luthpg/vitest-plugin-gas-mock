# Architectural Decisions (ADR Summary)

## ADR-001: 静的解析による `map.json` 事前生成

- **決定**: `ts-morph` で `@types/google-apps-script` をビルド・テスト前に解析し、`generated/map.json` を生成してランタイムから参照する。
- **理由**: GAS の膨大な API（3,000+ インターフェース・160+ Enum）を手書きモックせず、メソッドチェーンと Enum を自動追従させるため。

## ADR-002: Vitest 5 `Mock` 受け入れに `MockInstance<any>` を採用

- **決定**: [`src/runtime/helpers.ts`](../src/runtime/helpers.ts) の `mockChain` で、関数ターゲット時の `value` 型に `Mock<any>` や型引数なしの `MockInstance` ではなく `MockInstance<any>`（`import type`）を追加する。
- **理由**:
  - Vitest 5 の `ReturnType<typeof vi.fn>` は `Mock<Procedure | Constructable>` に展開され、型引数なしの `MockInstance`（デフォルト `Procedure`）では不変性により代入不可になる。
  - `Mock<any>` はコールシグネチャを持つため、`Extract<Param, (...args: any[]) => any>` のような型推論を `any` に汚染する。
  - `MockInstance<any>` はコールシグネチャを持たず、すべての `vi.fn()` / `vi.spyOn()` を受け入れつつ通常オブジェクトやコールバックの型チェックを維持できる。

## ADR-003: `unbuild` から `tsdown`（Rolldown）への移行と TypeScript 7.1 ネイティブ `.d.ts` 生成（旧 `@typescript/typescript6` 併用の廃止）

- **決定**: ビルドツールを `unbuild`（`rollup-plugin-dts` + `@typescript/typescript6` フォールバック）から `tsdown`（Rolldown + `rolldown-plugin-dts`）へ移行し、`typescript@^7.1.2` 単体で型定義（`.d.mts`, `.d.cts`, 互換 `.d.ts`）を生成する。
- **理由**: `tsdown` 内部の `rolldown-plugin-dts` が TypeScript 7.1 の宣言生成 API（`tsgo` バックエンド）をネイティブサポートしているため、`@typescript/typescript6` 互換パッケージを廃止して依存を大幅に削減しつつ、ESM/CJS 両フォーマットの共有チャンク（`overrideRegistry` 単一性）と外部 `map.json` 参照を維持できるため。

## ADR-004: ゼロ依存の `.mjs` ナレッジ検証スクリプト

- **決定**: `scripts/knowledge/` の検証スクリプトを Node.js 標準モジュールのみの `.mjs` で実装する。
- **理由**: `devDependencies` や公開 tarball を肥大化させず、`tsconfig.json` や `tsdown` のビルド対象を汚染しないため。

## ADR-005: オーバーロード関数の型推論に「単一シグネチャ保持＋位置別マージ双変シグネチャ」を採用

- **決定**: [`src/runtime/types.ts`](../src/runtime/types.ts) および [`src/runtime/helpers.ts`](../src/runtime/helpers.ts) で `OverloadTuples<T>`（最大 10 オーバーロード）により全シグネチャを抽出し、単一シグネチャ関数は従来の反変シグネチャを厳密維持する一方、複数オーバーロード関数は位置別マージタプル（`MergeArgs`）＋双変メソッド構文（`BivariantCallback`）へ変換する。`mockChain` には `NoInfer<Target>` を適用して逆推論を防ぐ。
- **理由**:
  - TypeScript の `T extends (...args: infer A) => infer R` は最後のオーバーロードしか拾えず、`Group.hasUser` や `Sheet.getRange` で `TS2345` が発生する。
  - 単純な関数ユニオン `((...A1) => R1) | ((...A2) => R2)` にすると、引数長の異なる `UrlFetchApp.fetch` や `Spreadsheet.toast` で型注釈なしコールバックが `TS7006` となり既存利用コードに対して破壊的退行になる。
  - 位置別マージ＋双変メソッド型により、異アリティ間で個別定義にない交差引数組合せが許容される微小なトレードオフはあるものの、個別オーバーロード記述・文脈型推論維持・不正位置型/引数超過/戻り値不一致の検出をすべて両立できる。
