# Internal Design Patterns

## 1. Proxy ベースの遅延チェーンモック生成（[`src/runtime/factory.ts`](../src/runtime/factory.ts)）

- `createMock(className, currentPath)` は `vi.fn()` をターゲットとした `Proxy` を返す。
- プロパティアクセス時の解決順序：
  1. シンボル・特殊プロパティ（`then`, `toJSON`）はそのまま `Reflect.get`（Promise 誤認・シリアライズ事故防止）。
  2. `classDef.p`（プロパティ定義）→ `resolveReturnValue`
  3. `classDef.v`（Enum メンバー）→ 定数値をそのまま返す
  4. `classDef.m`（メソッド定義）→ キャッシュ済みの `vi.fn()` を返すか新規生成し、`getOverride(nextPath)` を最優先評価してから `resolveReturnValue` + 次元数（`d` / `ii`）に応じた配列ラップを返す
  5. ネストされたクラス/Enum（`${actualClassName}.${paramName}`）→ 再帰的に `createMock`
- 名前空間衝突回避のため、`generator/analyzer.ts` で重複インターフェースは `Namespace.ClassName`（FQN）として格納される。`factory.ts` はチェーン内部（`path.includes('.')`）では同名ルートサービス/Enum よりも呼び出し元サービスの名前空間 FQN（`SERVICE_NAMESPACE_MAP` 経由）を優先解決し、単純名未登録時はフォールバック込みで FQN を解決する。名前空間を共有する Advanced Services（`Calendar`, `Content`, `Drive`, `Drive_v2`, `Gmail`, `Slides`）では `<Namespace>.Schema.*` / `<Namespace>.Collection.*` を優先し、対応する Standard Services（`CalendarApp`, `ContentService`, `DriveApp`, `GmailApp`, `SlidesApp`）では直下の `<Namespace>.<Class>` のみに限定して Enum（例: `DriveApp.Permission`）の誤上書きを防ぐ。

## 2. 型推論ユーティリティ（[`src/runtime/types.ts`](../src/runtime/types.ts)）

- `Get<T, P>` はテンプレートリテラル型でドット区切りパスを再帰分解する。途中ノードが関数型 `(...args: any[]) => infer R` の場合は戻り値型 `R` を展開して次セグメントへ進む。
- `DeepPartial<T>` は必ず **関数型 → 配列型 → `Date` → 一般 `object` → プリミティブ** の順で分岐する（TypeScript では関数や配列も `extends object` を満たすため）。

## 3. マップ圧縮と依存分離（[`generator/analyzer.ts`](../generator/analyzer.ts), [`src/runtime/loader.ts`](../src/runtime/loader.ts)）

- `generated/map.json` のサイズ削減のため、短縮キー（`k`, `m`, `rt`, `ic`, `ol`, `ii`, `d`, `p`, `t`, `ir`, `v`）を採用し、デフォルト値（false / 0 / 1）は省略する。
- `src/runtime/loader.ts` は `generator/analyzer.ts` から型を import せず `MapEntry` / `GasMap` をローカル定義することで、ビルド時の `ts-morph` 依存混入を断ち切っている。

## 4. オーバーライド評価（[`src/runtime/helpers.ts`](../src/runtime/helpers.ts)）

- `overrideRegistry`（`Map<string, any>`）に `path -> value` を保持する。
- `factory.ts` は `typeof overrideValue === 'function'` なら引数を渡して実行し、それ以外は静的値としてそのまま返す（`vi.fn()` も関数なので自然に呼び出され、呼び出し履歴が記録される）。
