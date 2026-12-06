# Poker Trainer

手機友善的網頁德州撲克練習工具。教學由淺入深，目標是在 Natural8（N8）的 NL2 6-max 穩定獲利。

第一版先做 6-max 翻前開加注（RFI）範圍練習。課程與範圍是資料檔，放在 `content/`。

- 試玩（GitHub Pages）：https://billyang230.github.io/poker-trainer/
- 架構：[`docs/architecture.md`](docs/architecture.md)
- 路線圖：[`docs/roadmap.md`](docs/roadmap.md)
- 給 Claude Code 的說明：[`CLAUDE.md`](CLAUDE.md)

## 本機開發

需要 Node 20（見 `.nvmrc`）。

```bash
npm ci
npm test
npm run typecheck
npm run web:dev
```

建置靜態網站：

```bash
npm run web:build
```

產物在 `web/dist/`，由 GitHub Actions 部署到 GitHub Pages。本專案不上 Vercel、Supabase 或 Railway。

## 範圍資料

`content/ranges/` 是 6-max NL2 的 RFI 參考範圍。UTG 已由教練確認；HJ／CO／BTN／SB 為暫定（每個位置比前一個位置放寬一檔），待教練規格替換。

## 授權

MIT。見 [LICENSE](LICENSE)。
