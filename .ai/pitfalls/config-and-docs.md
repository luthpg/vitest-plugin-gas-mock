# Pitfalls: Config & Docs

### ナレッジ内での `file:///` 絶対パス混入

- **NG**: `AGENTS.md`, `.ai/`, `.agents/skills/` 内に `file:///C:/Users/...` のようなマシン固有の絶対パスを書く。
- **OK**: すべてリポジトリ内相対パス（例: `` `[package.json](../../package.json)` ``）で記述し、`pnpm check:knowledge` で検証する。
- **理由**: 別環境・CI・他開発者のマシンでリンク切れになり、`check-knowledge-refs.mjs` で失敗するため。
- **参照**: [`scripts/knowledge/check-knowledge-refs.mjs`](../../scripts/knowledge/check-knowledge-refs.mjs)

### `AGENTS.md` / `.ai/` の肥大化と二重記載

- **NG**: `AGENTS.md` に API 詳細仕様や手順を直接書き込んで 100 行を超える、または `.ai/` と `README.md` に同じ仕様を丸写しする。
- **OK**: `AGENTS.md` は 100 行以内のルーティング起点に留め、詳細は `.ai/` へ分離し、`README.md` とは役割を分担する。
- **理由**: 常時ロードされるトークンコストを抑え、SSoT 崩壊（片方だけ更新される事故）を防ぐため。
- **参照**: [`AGENTS.md`](../../AGENTS.md), [`.ai/README.md`](../README.md)
