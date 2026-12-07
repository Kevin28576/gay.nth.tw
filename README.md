# gay.nth.tw — 彩虹指數測量儀

輸入名字，測出你的彩虹指數，再依分數推薦一場真實的同志遊行。

- 同一個名字永遠得到同一個分數
- 依分數推薦近期的真實活動（台北、東京、曼谷、杜林⋯⋯），附倒數與來源連結
- 分享連結 `?name=xxx` 會顯示該名字的分數預覽圖（Facebook / LINE / Discord / Threads / X）
- 零依賴，只用 Node 內建模組

## 執行

```bash
npm start
# 或
node index.js --port 3000
```

Port 優先順序：`--port` 參數 > `SERVER_PORT` > `PORT` > `3000`。

| 環境變數 | 說明 | 預設 |
|---|---|---|
| `SERVER_PORT` / `PORT` | 監聽的 port | `3000` |
| `HOST` | 監聽的位址 | `0.0.0.0` |
| `SITE_URL` | 對外網址，用於分享預覽圖的完整網址 | `https://gay.nth.tw` |

`node index.js` 與 `ts-node --esm index.js` 都能啟動。

## 專案結構

```
index.js              伺服器：測量 API、活動 API、個人化分享預覽
lib/copy.js           分數計算、評語、推坑句
public/index.html     前端頁面
public/og.jpg         首頁分享預覽圖
public/og/0-100.jpg   每個分數的分享預覽圖
data/events.json      真實活動資料
tools/                產生分享預覽圖的模板與腳本
```

## 更新活動

編輯 `data/events.json`，伺服器每次請求都會重新讀取，不用重啟。

```json
{
  "name": "第 25 屆臺灣同志遊行",
  "city": "台北",
  "country": "TW",
  "start": "2027-10-30",
  "end": "2027-10-30",
  "status": "tentative",
  "vibe": 20,
  "note": "日期待主辦公告",
  "url": "https://..."
}
```

- `status`：`confirmed`（已確認）或 `tentative`（待確認）
- `vibe`：0–100，分數越接近越會被推薦（低分＝在地好入門，高分＝出國朝聖）
- `end` 可省略（單日活動）

## API

| 路徑 | 說明 |
|---|---|
| `GET /api/test?name=` | 回傳分數、評語與推薦活動 |
| `GET /api/events` | 近期與最近結束的活動 |
| `GET /healthz` | 健康檢查 |

## 重新產生分享預覽圖

修改 `tools/og-score.html` 或評語後，在 Windows 上執行（需要 Edge 或 Chrome）：

```powershell
./tools/render-og.ps1            # 全部 0–100
./tools/render-og.ps1 -Only 0,99 # 指定分數
```

## 文案

評語與推坑句都在 `lib/copy.js`：

- `COMMENTS`：依分數決定的評語，共 41 句，約每 2–3 分換一句。修改後要重新產生分享預覽圖（腳本會直接讀這個檔案）。
- `PITCHES`：推薦活動時的推坑句，依分數分 4 級，同級內依名字挑一句，可以自由增減，不用重產圖片。

## 授權

MIT
