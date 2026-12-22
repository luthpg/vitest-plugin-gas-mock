# Testing & Verification Strategy

## テスト構成

| 種別                 | 対象ファイル                                                                                                                                         | 検証内容                                                                                                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 型テスト             | [`tests/runtime/types.test-d.ts`](../tests/runtime/types.test-d.ts)                                                                                  | `Get`, `DeepPartial`, `mockChain` の型推論・オーバーロード関数推論（最大 8+・異アリティ・レスト引数・異戻り値）・Vitest 5 `Mock` 受け入れ・`@ts-expect-error` による異常系型エラー |
| 動的モックテスト     | [`tests/dynamic-mock.test.ts`](../tests/dynamic-mock.test.ts)                                                                                        | `mockChain` の静的値・コールバック・`vi.fn()`・`ScriptApp` / `Session` 等のランタイム動作                                                                                          |
| ファクトリ単体テスト | [`tests/runtime/factory.test.ts`](../tests/runtime/factory.test.ts), [`tests/runtime/factory_logic.test.ts`](../tests/runtime/factory_logic.test.ts) | `createMock`, FQN 解決、配列次元、Enum、fallback 動作                                                                                                                              |
| 統合テスト           | [`tests/integration.test.ts`](../tests/integration.test.ts)                                                                                          | `mockGas` プラグイン経由でのグローバル展開とメソッドチェーン                                                                                                                       |

## 必須検証コマンド

```bash
pnpm lint                                          # biome ci (.ts/.js/.json/.md/.yml 全体)
pnpm typecheck                                     # tsc --noEmit (TypeScript 7)
pnpm test                                          # pnpm generate && vitest --typecheck --run && vitest run --coverage
pnpm build                                         # pnpm generate && tsdown
pnpm pack:check                                    # npm pack --dry-run --ignore-scripts (tarball 混入チェック)
pnpm check:knowledge                               # ナレッジ参照リンク整合性 + 行数上限検証
pnpm check:doc-sync -- --base origin/main --strict # コミット前 Doc-Sync ゲート (作業ツリー + ブランチ差分)
pnpm check:doc-sync -- --base origin/main --ci     # プッシュ前・CI Doc-Sync ゲート (コミット済み差分限定)
```

## テスト作成・修正時のルール

1. **型テストの偽陽性防止**: 必ず正常系と異常系（`// @ts-expect-error`）を対で書き、`tsc --noEmit` と `vitest --typecheck --run` の両方で通ることを確認する。
2. **テスト間の状態分離**: `mockChain` を使うテストで他テストへの影響が出る場合は `clearMocks()` でリセットする。
3. **ビルド出力の確認**: 型定義を変更した場合は `pnpm build` 後に `dist/index.d.ts` / `.d.mts` / `.d.cts` に意図した型が出力され、`dist/index.mjs` / `.cjs` に `vitest` ランタイム import が増えていないことを目視確認する。
4. **公開物チェック**: `package.json` や `tsdown.config.ts` を変更したら `pnpm pack:check` で `dist/` 以外が混入していないことを確認する。
