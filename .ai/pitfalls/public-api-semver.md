# Pitfalls: Public API & SemVer

### `@types/google-apps-script` 更新による `GasRegistry` の不整合

- **NG**: `@types/google-apps-script` をバージョンアップした際に `GasRegistry` の全エントリの存在を `tsc --noEmit` で確認せず放置する。
- **OK**: 更新後は必ず `pnpm typecheck` と `pnpm test` を実行し、削除された Advanced Services（例: v2.0.19 で削除された `Analytics`, `AnalyticsReporting`, `Appsactivity`）を整理する。
- **理由**: 存在しない名前空間メンバーが残ると、`tsc --noEmit` や利用側ビルドで `TS2694` エラーが発生するため。
- **参照**: [`src/runtime/types.ts`](../../src/runtime/types.ts)

### `GasRegistry` とランタイム `map.json` の乖離

- **NG**: `GasRegistry` にサービスを追加したが、ランタイムの `generated/map.json` / `src/setup.ts` でモック展開されるか確認しない。
- **OK**: `pnpm generate` で生成された `generated/map.json` に対象サービス・メソッドが存在し、`src/setup.ts` の `blacklist` に含まれないことを単体テストとあわせて確認する。
- **理由**: 型推論は通っても実行時に `ReferenceError` や未モック挙動になるのを防ぐため。
- **参照**: [`src/setup.ts`](../../src/setup.ts), [`generator/analyzer.ts`](../../generator/analyzer.ts)
