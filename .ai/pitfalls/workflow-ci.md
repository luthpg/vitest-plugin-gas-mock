# Pitfalls: Workflow & CI

### `check-doc-sync` の比較失敗・作業ツリー混入・複数コミット漏れ

- **NG**: `fetch-depth: 1` のまま実行する、`--ci` で作業ツリー差分を合算する、`push` 時に `HEAD~1` 固定で比較する、または Git 失敗を空差分として握りつぶす。
- **OK**: `fetch-depth: 0` を設定し、`--ci` では `--base` 指定のコミット差分のみを検査し、Git 失敗は非ゼロ終了とする。`push` 時は `${{ github.event.before }}` をベースにする。
- **理由**: 複数コミット push 時の未検査や、参照解決失敗時の偽陽性（変更なし扱い）を防ぐため。
- **参照**: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`scripts/knowledge/check-doc-sync.mjs`](../../scripts/knowledge/check-doc-sync.mjs)

### Vitest 5 と Node.js バージョンの不整合・タグ version 不一致・`workflow_dispatch` 誤公開

- **NG**: Vitest 5.x（`engines.node: ^22.12.0 || ^24.0.0 || >=26.0.0`）を Node 20.x で実行する、タグ名と `package.json` の `version` を照合せず公開する、または `workflow_dispatch` で `dry_run: false` をデフォルトにして任意ブランチから本番公開可能にする。
- **OK**: CI は Node 22.x / 24.x / 26.x（＋Vitest 4 互換ジョブ）、公開ワークフローは Node 24.x で実行し、`workflow_dispatch` はデフォルト `dry_run: true` かつ非 dry-run 時は `v<version>` タグ ref 一致を強制する。さらに CI で `dist/setup.{mjs,cjs}` の Node 直接ロード、tarball 必須ファイル・クリーン性検証、pack 後型解決スモークテストを通過させる。
- **理由**: サポート外 Node での実行時エラー、`with { type: 'json' }` 欠落や `@types/google-apps-script` 型解決不備の見逃し、意図しないバージョンの npm 誤公開を防ぐため。
- **参照**: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`.github/workflows/publish.yml`](../../.github/workflows/publish.yml)

### リリースワークフローの権限過剰・Provenance 欠落・アクション未ピン留め

- **NG**: `publish.yml` に不要な書き込み権限を付与する、`--provenance` / `--ignore-scripts` を外す、外部アクションをタグ参照のまま放置する、または PR CI で `pnpm run ci` を回さずリリース時に初めて落とす。
- **OK**: `permissions` は `contents: read` / `id-token: write` に限定し、`npm publish --provenance --access public --ignore-scripts`（プレリリースは `--tag next`）を維持する。外部アクションは `gh actions-lock`（[`.github/workflows/actions.lock`](../../.github/workflows/actions.lock)）で SHA ピン留めし、PR CI でも `pnpm run ci` と tarball クリーン性検証を必須実行する。
- **理由**: サプライチェーンセキュリティ（OIDC Provenance・SHA ピン留め）と最小権限原則を守り、リリース失敗を事前に防ぐため。
- **参照**: [`.github/workflows/publish.yml`](../../.github/workflows/publish.yml), [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`.github/workflows/actions.lock`](../../.github/workflows/actions.lock)
