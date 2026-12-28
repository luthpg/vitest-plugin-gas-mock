# Pitfalls: Public API & SemVer

### `@types/google-apps-script` 更新による `GasRegistry`・名前空間・オーバーロードの不整合

- **NG**: `@types/google-apps-script` をバージョンアップした際に `GasRegistry`・`SERVICE_NAMESPACE_MAP`・`OverloadTuples` 上限の整合を確認せず放置する（または静的な大容量 XML スナップショットに依存する）。
- **OK**: 更新後は必ず `pnpm typecheck` と `pnpm test`（[`tests/upstream-sync.test.ts`](../../tests/upstream-sync.test.ts) による上流 `.d.ts` 直接スキャン）を実行し、追加・削除されたサービス（例: v2.0.19 で削除された `Analytics`, `AnalyticsReporting`, `Appsactivity`）や最大オーバーロード数を機械検証・同期する。
- **理由**: 存在しない名前空間メンバーが残ると `TS2694` が発生し、新規サービスの `GasRegistry` / `SERVICE_NAMESPACE_MAP` 漏れやオーバーロード数超過は型推論・ランタイム FQN 解決のサイレント劣化を招くため。
- **参照**: [`src/runtime/types.ts`](../../src/runtime/types.ts), [`src/runtime/factory.ts`](../../src/runtime/factory.ts), [`tests/upstream-sync.test.ts`](../../tests/upstream-sync.test.ts)

### `GasRegistry` とランタイム `map.json` の乖離

- **NG**: `GasRegistry` にサービスを追加したが、ランタイムの `generated/map.json` / `src/setup.ts` でモック展開されるか確認しない。
- **OK**: `pnpm generate` で生成された `generated/map.json` に対象サービス・メソッドが存在し、`src/setup.ts` の `blacklist` に含まれないことを単体テストとあわせて確認する。
- **理由**: 型推論は通っても実行時に `ReferenceError` や未モック挙動になるのを防ぐため。
- **参照**: [`src/setup.ts`](../../src/setup.ts), [`generator/analyzer.ts`](../../generator/analyzer.ts)
