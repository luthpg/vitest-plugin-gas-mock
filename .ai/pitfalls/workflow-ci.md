# Pitfalls: Workflow & CI

### `check-doc-sync` の比較失敗・作業ツリー混入・複数コミット漏れ

- **NG**: `fetch-depth: 1` のまま実行する、`--ci` で作業ツリー差分を合算する、`push` 時に `HEAD~1` 固定で比較する、または Git 失敗を空差分として握りつぶす。
- **OK**: `fetch-depth: 0` を設定し、`--ci` では `--base` 指定のコミット差分のみを検査し、Git 失敗は非ゼロ終了とする。`push` 時は `${{ github.event.before }}` をベースにする。
- **理由**: 複数コミット push 時の未検査や、参照解決失敗時の偽陽性（変更なし扱い）を防ぐため。
- **参照**: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`scripts/knowledge/check-doc-sync.mjs`](../../scripts/knowledge/check-doc-sync.mjs)

### Vitest 5 と Node.js バージョンの不整合・タグ version 不一致

- **NG**: Vitest 5.x（`engines.node: ^22.12.0 || ^24.0.0 || >=26.0.0`）を Node 20.x で実行する、またはタグ名と `package.json` の `version` を照合せず公開する。
- **OK**: CI は Node 22.x / 24.x / 26.x、公開ワークフローは Node 24.x で実行し、公開前に `GITHUB_REF_NAME`（先頭 `v` 除去）と `package.json` `version` の一致を検証する。
- **理由**: サポート外 Node での実行時エラーや、意図しないバージョンの npm 誤公開を防ぐため。
- **参照**: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`.github/workflows/publish.yml`](../../.github/workflows/publish.yml)

### リリースワークフローの権限過剰・Provenance 欠落・アクション未ピン留め

- **NG**: `publish.yml` に不要な書き込み権限を付与する、`--provenance` / `--ignore-scripts` を外す、外部アクションをタグ参照のまま放置する、または PR CI で `pnpm run ci` を回さずリリース時に初めて落とす。
- **OK**: `permissions` は `contents: read` / `id-token: write` に限定し、`npm publish --provenance --access public --ignore-scripts`（プレリリースは `--tag next`）を維持する。外部アクションは `gh actions-lock`（[`.github/workflows/actions.lock`](../../.github/workflows/actions.lock)）で SHA ピン留めし、PR CI でも `pnpm run ci` と tarball クリーン性検証を必須実行する。
- **理由**: サプライチェーンセキュリティ（OIDC Provenance・SHA ピン留め）と最小権限原則を守り、リリース失敗を事前に防ぐため。
- **参照**: [`.github/workflows/publish.yml`](../../.github/workflows/publish.yml), [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`.github/workflows/actions.lock`](../../.github/workflows/actions.lock)
