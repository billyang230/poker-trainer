# 範圍資料

唯一來源：`ranges.json`（教練 Ace 課程規格 v1.0，與 `docs/course_spec.md` 第 3 章、第 6.2 節相同）。

- 12 個 13×13 純策略矩陣。格子代碼：`R` 開池加注、`3` 3bet、`4` 4bet、`5` 5bet（全下）、`C` 跟注、`F` 棄牌。
- 涵蓋 UTG／HJ／CO／BTN／SB 的 RFI，以及 BB vs BTN、SB vs BTN、BTN vs CO、面對 3bet、面對 4bet。
- v1.0 不出題的情境（例如 BB 對 UTG）沒有對應表，不要自行發明範圍。
- 已確認的範圍只能依教練新規格修改。載入時必須通過 `src/ranges.ts` 的驗證（見規格第 7 章第 1 項）。

先前依「每個位置放寬一檔」暫定的分檔（`rfi-6max-*.json`）已刪除，改以本檔為準。BTN／SB 以教練表為準（SB ⊂ BTN，不是比 BTN 更寬）。
