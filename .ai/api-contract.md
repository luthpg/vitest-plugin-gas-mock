# Public API Contract

## エントリポイント一覧（[`package.json`](../package.json) `exports`）

| エントリ  | ESM                | CJS                | 型定義（ESM / CJS / 互換）                                        | 役割                                 |
| --------- | ------------------ | ------------------ | ----------------------------------------------------------------- | ------------------------------------ |
| `.`       | `./dist/index.mjs` | `./dist/index.cjs` | `./dist/index.d.mts`, `./dist/index.d.cts`（`./dist/index.d.ts`） | プラグイン本体・モック操作ヘルパー   |
| `./setup` | `./dist/setup.mjs` | `./dist/setup.cjs` | `./dist/setup.d.mts`, `./dist/setup.d.cts`（`./dist/setup.d.ts`） | `globalThis` への GAS モック自動展開 |

## 公開関数（[`src/index.ts`](../src/index.ts)）

### `mockGas(): Plugin`

- Vitest プラグイン（内部 `name: 'vitest-plugin-gas-mock'`、`v0.5.0` で旧仮称 `'vite-plugin-gasmock'` から改称）を返す。`config` フックで `config.test.setupFiles` の先頭に同梱の `setup` ファイルパスを重複なく配置する（`void` を返し Vite の `mergeConfig` 配列連結による重複を防止する）。
- 既存の `setupFiles`（文字列または配列）の元配列を破壊せず、利用者の setup ファイル実行前に GAS グローバルが注入された状態にする（`sequence.setupFiles` に `'parallel'` を指定しない場合）。

### `mockChain<P extends string, Target = Get<GasRegistry, P>>(path: P, value: MockChainValue<NoInfer<Target>>): void`

- 指定したドット区切りパス（例: `'SpreadsheetApp.getActiveSpreadsheet.getSheetByName'`）のメソッド戻り値をオーバーライドする。
- `NoInfer<Target>`（TypeScript 5.4+ 組み込み）により、`value` 引数からの意図しない `Target` 逆推論を防止する。
- `Target` が関数型の場合、`value` は以下のいずれかを受け入れる：
  1. 動的コールバック: `DeepPartialFunction<Target>`（単一シグネチャは厳密な反変 `(...args: Args) => DeepPartial<R>`、複数オーバーロードは最大 10 シグネチャを位置別マージした双変シグネチャ）
  2. 静的戻り値: `DeepPartial<OverloadReturnType<Target>>`（全オーバーロードの戻り値型ユニオン）
  3. Vitest モック関数: `MockInstance<any>`（`vi.fn()`, `ReturnType<typeof vi.fn>`, `vi.spyOn()` 等）
- `Target` が非関数型の場合、`value` は厳格に `DeepPartial<Target>` のみを受け入れる（`| any` へのフォールバックを禁止）。
- `Target` が `GasRegistry` に存在しない場合でも第 2 型引数で明示指定可能。パス不正で `Target = never` となる場合は型エラーとする。
- **Auto-Proxy Fallback**: メソッドを持つ GAS クラスを返すオーバーライドがプレーンオブジェクト（`DeepPartial`）またはその配列を返した場合、ユーザー定義メンバーを優先しつつ未指定の GAS メンバーを `createMock` Proxy へ再帰的にフォールバックする（下位 `mockChain` オーバーライドも維持）。返却されたプレーンオブジェクトは透過 Proxy でラップされるため、元の生オブジェクトとの厳密な参照同一性（`===` / `!==`、`Set.delete`、`filter(t => t !== target)` 等）は一致しない（実 GAS 同様に `getUniqueId()` / `getId()` / `getSheetId()` 等の ID 比較、または `isPlainObject` 対象外のクラスインスタンス利用を推奨）。ネスト内のチェーン可能な `vi.fn()` メソッドは再帰ラップのため `apply` Proxy で包まれるため、スパイ状態・呼び出し履歴・同一プロパティ参照安定性は維持されるが、元関数との `===` 参照同一性は変わる（固定データプロパティ `configurable: false && writable: false` は Proxy 不変条件に従い元関数をそのまま返し、その戻り値には再帰フォールバック・下位 `mockChain` 解決を適用しない）。メソッドを持たない純粋 Schema / DTO オブジェクト（例: `Drive.Files.list` の戻り値）はプレーンオブジェクトのまま返す。

### `clearMocks(): void`

- `mockChain` で登録したすべてのオーバーライドを `overrideRegistry.clear()` で初期化する（テスト間の状態分離用）。

## 公開型契約（[`src/index.ts`](../src/index.ts) / [`src/runtime/types.ts`](../src/runtime/types.ts)）

- [`src/index.ts`](../src/index.ts) からは **`GasRegistry`** と **`DeepPartial`** の 2 型のみを `export type` で明示公開する（`Get`, `MockChainValue`, `DeepPartialFunction`, `OverloadReturnType` は内部補助型）。
- **`GasRegistry`**: `@types/google-apps-script` に存在するすべての有効グローバル宣言（`console`・内部型 `Date2` を除く全 64 件）を網羅するインターフェース。標準サービス（`SpreadsheetApp`, `DriveApp`, `UrlFetchApp`, `ScriptApp`, `MailApp`, `Session`, `Browser`, `Logger`, `HtmlService`, `ContentService`, `PropertiesService`, `CacheService`, `LockService`, `Utilities` 等）、アドオンサービス（`AddOnsResponseService`, `ConferenceDataService`）、グローバル Enum（`Charset`, `DigestAlgorithm`, `MacAlgorithm`, `RsaAlgorithm`）、`@deprecated` TSDoc 付きレガシーグローバル（`ScriptProperties`, `UserProperties`）、および全 Advanced Services（`Sheets`, `Slides`, `Gmail`, `Drive`, `Drive_v2`, `People`, `Tasks`, `YouTube`, `Admin*` 等）を含む。
- **`DeepPartial<T>`**:
  - 単一シグネチャ関数は引数型（反変性・パラメータ名）をそのまま保持し、戻り値型に再帰的に `DeepPartial` を適用する（`{}` に潰さない）。
  - 複数オーバーロードを持つ関数（最大 10 シグネチャ、GAS 実最大 8）は、引数を位置ごとにユニオン＋任意化＋レスト引数終端した単一の双変メソッド型へ畳み込み、戻り値型は全オーバーロードの戻り値型ユニオンへ `DeepPartial` を適用する。これにより個別オーバーロード指定（例: `Group.hasUser` の `(email: string) => boolean`）と型注釈なしコールバックの文脈型推論（`TS7006` 回避）を両立する（トレードオフとして、異アリティ間で個別定義にない交差引数組合せは許容されるが、位置ごとの不正型・引数超過・戻り値不一致は検出される）。
  - 可変配列は `DeepPartial<U>[]`、`readonly` 配列は `readonly DeepPartial<U>[]` として配列型と `readonly` 属性を維持する。
  - `Date` はそのまま `Date` を維持し、`any` / `never` は安全に短絡する。
  - 一般オブジェクトは全プロパティをオプショナルかつ再帰的に `DeepPartial` 化する。
- **`Get<T, P>`**: ユニオン分配と `NonNullable<T>` を適用し、`| undefined` を持つ Advanced Services や異戻り値オーバーロード（例: `Drive_v2.Files.get` の `File | string`）を含むメソッドチェーンも安全に解決する。

## 非推奨・破壊的変更ポリシー（`1.x` SemVer 安定版契約）

- `v1.0.0` 以降、SemVer `1.x` 安定版ポリシーを適用する。エクスポートパス（`.` / `./setup`）・公開関数（`mockGas`, `mockChain`, `clearMocks`）・公開型（`GasRegistry`, `DeepPartial`）・プラグイン内部名（`'vitest-plugin-gas-mock'`）・サポート要件（Node.js `^22.12.0 || >=24.0.0`、Vitest `^4 || ^5`、`@types/google-apps-script` `^2.0.0`、TypeScript `>= 5.4`）の削除や非互換変更はメジャーバージョンアップ（`2.0.0`）とする。
- 後方互換を保つ機能追加・新規 GAS サービス追従・オプション拡充はマイナーバージョンアップ（`1.x.0`）、バグ修正・内部改善はパッチバージョンアップ（`1.0.x`）とする。
- `@types/google-apps-script` の更新により廃止・削除された上流サービス型（旧 Advanced Services 等）は、`GasRegistry` 上でビルド・型チェックエラーを起こさないよう上流同期として整合を取る。
