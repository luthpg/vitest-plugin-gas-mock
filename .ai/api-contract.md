# Public API Contract

## エントリポイント一覧（[`package.json`](../package.json) `exports`）

| エントリ  | ESM                | CJS                | 型定義              | 役割                                 |
| --------- | ------------------ | ------------------ | ------------------- | ------------------------------------ |
| `.`       | `./dist/index.mjs` | `./dist/index.cjs` | `./dist/index.d.ts` | プラグイン本体・モック操作ヘルパー   |
| `./setup` | `./dist/setup.mjs` | `./dist/setup.cjs` | `./dist/setup.d.ts` | `globalThis` への GAS モック自動展開 |

## 公開関数（[`src/index.ts`](../src/index.ts)）

### `mockGas(): Plugin`

- Vitest プラグインを返す。`config` フックで `test.setupFiles` に同梱の `setup` ファイルパスを自動追加する。
- 既存の `setupFiles`（文字列または配列）を破壊せず末尾に追加する。

### `mockChain<P extends string, Target = Get<GasRegistry, P>>(path: P, value: ...): void`

- 指定したドット区切りパス（例: `'SpreadsheetApp.getActiveSpreadsheet.getSheetByName'`）のメソッド戻り値をオーバーライドする。
- `Target` が関数型 `(...args: infer Args) => infer R` の場合、`value` は以下のいずれかを受け入れる：
  1. 動的コールバック: `(...args: Args) => DeepPartial<R>`
  2. 静的戻り値: `DeepPartial<R>`
  3. Vitest モック関数: `MockInstance<any>`（`vi.fn()`, `ReturnType<typeof vi.fn>`, `vi.spyOn()` 等）
- `Target` が `GasRegistry` に存在しない場合でも第 2 型引数で明示指定可能。

### `clearMocks(): void`

- `mockChain` で登録したすべてのオーバーライドを `overrideRegistry.clear()` で初期化する（テスト間の状態分離用）。

## 公開型契約（[`src/runtime/types.ts`](../src/runtime/types.ts)）

- **`GasRegistry`**: 主要 GAS グローバルサービス（`SpreadsheetApp`, `DriveApp`, `UrlFetchApp`, `ScriptApp`, `MailApp`, `Session`, `Logger`, `HtmlService`, `ContentService`, `PropertiesService`, `CacheService`, `LockService`, `Utilities` 等）および `@types/google-apps-script` に存在する Advanced Services をマッピングするインターフェース。
- **`DeepPartial<T>`**:
  - 関数型は引数型を保持し戻り値型に再帰的に `DeepPartial` を適用する（`{}` に潰さない）。
  - 可変配列は `DeepPartial<U>[]`、`readonly` 配列は `readonly DeepPartial<U>[]` として配列型と `readonly` 属性を維持する。
  - `Date` はそのまま `Date` を維持する。
  - 一般オブジェクトは全プロパティをオプショナルかつ再帰的に `DeepPartial` 化する。
- **`Get<T, P>`**: 各セグメント解決時に `NonNullable<T>` を適用し、`| undefined` を持つ Advanced Services や nullable チェーンも安全に解決する。

## 非推奨・破壊的変更ポリシー

- 公開関数・エクスポートパスの削除や引数・戻り値型の非互換変更は SemVer メジャー変更とする（`0.x` 帯での機能追加・公開 API 拡充はマイナーバージョンアップとする。例: `0.3.0`）。
- `@types/google-apps-script` の更新により削除された Advanced Service 型は、`GasRegistry` 上でビルドエラーを起こさないよう整合を取る。
