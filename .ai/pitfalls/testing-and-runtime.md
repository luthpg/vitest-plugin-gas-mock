# Pitfalls: Testing & Runtime

### TypeScript 7 / `vitest --typecheck` で `GoogleAppsScript` が解決できない

- **NG**: `tsconfig.json` に `"types"` を指定せず、`src/runtime/types.ts` にも `/// <reference types="google-apps-script" />` を置かない。
- **OK**: [`tsconfig.json`](../../tsconfig.json) に `"types": ["google-apps-script", "node"]` を明記し、[`src/runtime/types.ts`](../../src/runtime/types.ts) 先頭に `/// <reference types="google-apps-script" />` を記述する。
- **理由**: TypeScript 7 では `@types/*` の暗黙読み込みが廃止されており、`vitest --typecheck` の一時 tsconfig 下ではトリプルスラッシュ参照がないと `TS2503` が発生するため。
- **参照**: [`tsconfig.json`](../../tsconfig.json), [`src/runtime/types.ts`](../../src/runtime/types.ts)

### Proxy が `then` / `toJSON` を横取りして Promise やシリアライズが壊れる

- **NG**: `factory.ts` の Proxy `get` トラップで `prop === 'then' || prop === 'toJSON'` や `typeof prop === 'symbol'` の除外を消す。
- **OK**: 特殊プロパティは常に `Reflect.get(target, prop, receiver)` へフォールスルーする。
- **理由**: `await` 時に thenable と誤認されてハングしたり、`expect().toEqual()` / `JSON.stringify` が無限再帰するのを防ぐため。
- **参照**: [`src/runtime/factory.ts`](../../src/runtime/factory.ts)
