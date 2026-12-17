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

## ADR-003: TypeScript 7 + `unbuild` 構成での `@typescript/typescript6` 併用

- **決定**: `typescript@^7.0.2` を使用しつつ、[`package.json`](../package.json) の `devDependencies` に `@typescript/typescript6` を導入する。
- **理由**: TypeScript 7 には JS 版 Compiler API が同梱されず、`unbuild` 内部の `rollup-plugin-dts` が `.d.ts` 生成時に `@typescript/typescript6` へフォールバックするため。

## ADR-004: ゼロ依存の `.mjs` ナレッジ検証スクリプト

- **決定**: `scripts/knowledge/` の検証スクリプトを Node.js 標準モジュールのみの `.mjs` で実装する。
- **理由**: `devDependencies` や公開 tarball を肥大化させず、`tsconfig.json` や `unbuild` のビルド対象を汚染しないため。
