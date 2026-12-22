# Pitfalls: Packaging & Types

### Vitest 5 の `ReturnType<typeof vi.fn>` が `mockChain` で型エラーになる

- **NG**: 関数ターゲットの `value` 型を `((...args: Args) => DeepPartial<R>) | DeepPartial<R>` のみにする、または `Mock<any>` / 型引数なし `MockInstance` を足す。
- **OK**: `import type { MockInstance } from 'vitest'` を使い、`MockInstance<any>` をユニオンに追加する。
- **理由**: Vitest 5 の `ReturnType<typeof vi.fn>` は `Mock<Procedure | Constructable>` に展開され、不変な `MockInstance`（デフォルト `Procedure`）に代入できず、`Mock<any>` はコールシグネチャによりコールバック型推論を汚染するため。
- **参照**: [`src/runtime/helpers.ts`](../../src/runtime/helpers.ts), [`decisions.md`](../decisions.md)

### `DeepPartial<T>` が関数型を `{}` に潰し、配列・`readonly` 配列・`Date` を破壊する

- **NG**: 先頭で `extends object` に落とす、または `readonly (infer U)[]` を可変 `DeepPartial<U>[]` に変換する。
- **OK**: 関数型 `(...args: infer A) => infer R` → 可変配列 `(infer U)[]` → `readonly (infer U)[]` → `Date` → `object` の順に分岐する。
- **理由**: TypeScript では関数も配列も `extends object` を満たすためメソッド型が消失し、また `readonly` を落とすと `readonly string[]` を渡す `mockChain` 呼び出しが型エラーになるため。
- **参照**: [`src/runtime/types.ts`](../../src/runtime/types.ts), [`tests/runtime/types.test-d.ts`](../../tests/runtime/types.test-d.ts)

### オーバーロード関数の `infer` が末尾シグネチャのみを拾う / 関数ユニオン化で `TS7006` が出る

- **NG**: `T extends (...args: infer A) => infer R` のみで GAS メソッドを推論する、またはオーバーロードを単純な関数ユニオン `((...A1) => R1) | ((...A2) => R2)` に展開する。
- **OK**: `OverloadTuples<T>` で全オーバーロード（最大 10）を抽出し、単一シグネチャは従来通り保持、複数オーバーロード時は位置別マージタプル＋双変メソッド型（`BivariantCallback`）に変換する。また `mockChain` では `NoInfer<Target>` を用いて `value` からの逆推論を防ぐ。
- **理由**: TypeScript の `infer` は最後のオーバーロードしか拾えず `Group.hasUser` や `Sheet.getRange` で `TS2345` になり、一方で関数ユニオン化すると引数長の異なる `UrlFetchApp.fetch` 等で型注釈なしコールバックが `TS7006` になるため。
- **参照**: [`src/runtime/types.ts`](../../src/runtime/types.ts), [`src/runtime/helpers.ts`](../../src/runtime/helpers.ts)

### `tsdown` 移行時の `map.json` インライン化・`overrideRegistry` 複製・`.d.ts` 欠落

- **NG**: `tsdown` で `generated/map.json` を外部化せずバンドルする、CJS のコード分割を無効化する、または `dist/*.d.mts` のみ生成して `dist/*.d.ts` を欠落させる。
- **OK**: `external-map-json` プラグイン＋`deps.neverBundle`＋`copy` で `dist/runtime/map.json` を外部化し、デフォルトのコード分割で `index` / `setup` 間の `overrideRegistry` 共有チャンクを維持し、`onSuccess` で互換 `.d.ts` を出力する（`typescript@^7.1.2` により `@typescript/typescript6` 不要で `tsgo` 生成可能）。
- **理由**: `map.json`（約 930 KB）が ESM/CJS 両方に重複埋め込みされ、`overrideRegistry` が分裂すると `mockChain` が機能せず、`dist/index.d.ts` 欠落で `package.json` `exports` 契約が壊れるため。
- **参照**: [`package.json`](../../package.json), [`tsdown.config.ts`](../../tsdown.config.ts)

### ビルド成果物への `vitest` ランタイム依存混入・tarball 汚染

- **NG**: `helpers.ts` や `plugin.ts` で `vitest` を値 `import` する、または `package.json` の `"files": ["dist"]` を外す。
- **OK**: 型参照は `import type` を徹底し、`pnpm pack:check` で `dist/` のみが梱包されることを確認する。
- **理由**: 利用側バンドルへの不要なランタイム依存混入や、`.ai/`・`scripts/` 等の公開 tarball 汚染を防ぐため。
- **参照**: [`package.json`](../../package.json), [`invariants.md`](../invariants.md)
