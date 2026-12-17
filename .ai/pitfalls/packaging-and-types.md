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

### TypeScript 7 + `unbuild` で `rollup-plugin-dts` が失敗する

- **NG**: `typescript@^7` のみインストールして `unbuild -c` を実行する。
- **OK**: `devDependencies` に `@typescript/typescript6` を維持する。
- **理由**: TypeScript 7 には JS 版 Compiler API が同梱されず、`rollup-plugin-dts` が `@typescript/typescript6` へフォールバックする必要があるため。
- **参照**: [`package.json`](../../package.json), [`build.config.ts`](../../build.config.ts)

### ビルド成果物への `vitest` ランタイム依存混入・tarball 汚染

- **NG**: `helpers.ts` や `plugin.ts` で `vitest` を値 `import` する、または `package.json` の `"files": ["dist"]` を外す。
- **OK**: 型参照は `import type` を徹底し、`pnpm pack:check` で `dist/` のみが梱包されることを確認する。
- **理由**: 利用側バンドルへの不要なランタイム依存混入や、`.ai/`・`scripts/` 等の公開 tarball 汚染を防ぐため。
- **参照**: [`package.json`](../../package.json), [`invariants.md`](../invariants.md)
