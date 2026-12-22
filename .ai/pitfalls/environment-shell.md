# Pitfalls: Environment & Shell

### Windows PowerShell 5.1 での `&&` / POSIX コマンド使用

- **NG**: Windows PowerShell 5.1 環境で `&&` や `||` でコマンド連結したり、`rm -rf` / `head -n` 等の POSIX コマンドを前提にする。
- **OK**: コマンドは `;`（または個別実行）で分け、`$LASTEXITCODE` を確認する。ファイル操作は PowerShell コマンドレットまたは Node.js スクリプトで行う。
- **理由**: PowerShell 5.1 は `&&` 演算子をサポートせず、POSIX フラグ差異で予期しないエラーになるため。
- **参照**: [`.agents/skills/pr-and-git-workflow/SKILL.md`](../../.agents/skills/pr-and-git-workflow/SKILL.md)

### オフライン・サンドボックス環境での `pnpm` メタデータ取得エラー

- **NG**: ネットワーク遮断環境で `packageManager` フィールド経由の Corepack / pnpm ダウンロードを待ち続ける。
- **OK**: ローカルの `.\node_modules\.bin\<tool>`（`tsc`, `vitest`, `biome`, `jiti`, `tsdown`）や `node scripts/knowledge/*.mjs` を直接実行する。
- **理由**: Corepack が `registry.npmjs.org` へ接続しようとしてタイムアウトするため。
- **参照**: [`package.json`](../../package.json)
