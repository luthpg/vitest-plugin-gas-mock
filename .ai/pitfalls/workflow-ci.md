# Pitfalls: Workflow & CI

### `check-doc-sync` が shallow clone で比較ベースを見つけられない
- **NG**: CI の `actions/checkout@v4` をデフォルト（`fetch-depth: 1`）のまま `pnpm check:doc-sync -- --base origin/main --ci` を実行する。
- **OK**: `actions/checkout@v4` に `fetch-depth: 0` を設定してベースブランチとの差分（`base...HEAD`）を確実に取得できるようにする。
- **理由**: shallow clone では共通祖先コミットが存在せず、`git diff` が失敗または誤判定するため。
- **参照**: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`scripts/knowledge/check-doc-sync.mjs`](../../scripts/knowledge/check-doc-sync.mjs)

### リリースワークフローの権限過剰・Provenance 欠落
- **NG**: `publish.yml` に不要な書き込み権限を付与する、または `--provenance` を外す。
- **OK**: `permissions` は `contents: read` / `id-token: write` に限定し、`npm publish --provenance --access public` を維持する。
- **理由**: サプライチェーンセキュリティ（OIDC Provenance）と最小権限原則を守るため。
- **参照**: [`.github/workflows/publish.yml`](../../.github/workflows/publish.yml)
