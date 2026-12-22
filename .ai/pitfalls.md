# Pitfalls Index（ドメイン別・キーワード逆引き）

## ドメイン一覧

| ドメイン               | ファイル                                                                   | 主な対象                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| レビュー・ガードレール | [`pitfalls/review-and-guardrails.md`](./pitfalls/review-and-guardrails.md) | 外部指摘の検証、SSoT/KISS、`as unknown as` 禁止、相対パス                                                |
| 梱包・型定義           | [`pitfalls/packaging-and-types.md`](./pitfalls/packaging-and-types.md)     | `DeepPartial`、オーバーロード型推論、Vitest 5 `MockInstance<any>`、`tsdown` + TS 7.1、`exports`、tarball |
| Public API / SemVer    | [`pitfalls/public-api-semver.md`](./pitfalls/public-api-semver.md)         | 暗黙の破壊的変更、`GasRegistry` と `@types/google-apps-script` 整合                                      |
| テスト・ランタイム     | [`pitfalls/testing-and-runtime.md`](./pitfalls/testing-and-runtime.md)     | `vitest --typecheck`、`/// <reference types>`、Proxy `then`/`toJSON`                                     |
| CI/CD・ワークフロー    | [`pitfalls/workflow-ci.md`](./pitfalls/workflow-ci.md)                     | `fetch-depth: 0`、OIDC `--provenance`、権限最小化                                                        |
| 環境・シェル           | [`pitfalls/environment-shell.md`](./pitfalls/environment-shell.md)         | Windows PowerShell 5.1/7 のコマンド分離、クォート、UTF-8                                                 |
| 設定・ドキュメント     | [`pitfalls/config-and-docs.md`](./pitfalls/config-and-docs.md)             | 相対パス限定、`file:///` 禁止、Biome と Markdown 責務分離                                                |

## キーワード逆引き索引

- **`ReturnType<typeof vi.fn>` / `MockInstance` / `Constructable`**: [`pitfalls/packaging-and-types.md`](./pitfalls/packaging-and-types.md)
- **`DeepPartial` / 関数が `{}` になる / 配列が壊れる**: [`pitfalls/packaging-and-types.md`](./pitfalls/packaging-and-types.md)
- **オーバーロード関数 / `TS2345` / `TS7006` / `NoInfer`**: [`pitfalls/packaging-and-types.md`](./pitfalls/packaging-and-types.md)
- **`tsdown` / `rolldown-plugin-dts` / `typescript@7.1` / `map.json` 外部化**: [`pitfalls/packaging-and-types.md`](./pitfalls/packaging-and-types.md)
- **`Cannot find namespace 'GoogleAppsScript'` / `vitest --typecheck`**: [`pitfalls/testing-and-runtime.md`](./pitfalls/testing-and-runtime.md)
- **`GasRegistry` / `@types/google-apps-script` 削除 API**: [`pitfalls/public-api-semver.md`](./pitfalls/public-api-semver.md)
- **`fetch-depth: 0` / `npm publish --provenance`**: [`pitfalls/workflow-ci.md`](./pitfalls/workflow-ci.md)
- **PowerShell `&&` 不可 / `git commit` コマンド分離**: [`pitfalls/environment-shell.md`](./pitfalls/environment-shell.md)
- **`file:///` 禁止 / リンク切れ**: [`pitfalls/config-and-docs.md`](./pitfalls/config-and-docs.md)
