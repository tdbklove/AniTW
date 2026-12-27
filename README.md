# AniTW 動畫情報站

查詢日本動畫資訊、人氣排行，以及台港澳可以觀看的正版平台。本站只提供連結，不提供影片播放或下載。

- 前台：當季新番、歷年總覽、排行榜、下架倒數、想看清單、資料錯誤回報
- 後台：待補清單、訪客回報、動畫與平台管理、下架發布、CSV 批次修改

完整的功能與設計規則寫在 [CLAUDE.md](CLAUDE.md)。

## 第一次啟動

以下指令都在專案的根目錄執行。

### 1. 安裝 Node.js

需要 **22.12 以上**的版本，可以到 [Node.js 官網](https://nodejs.org/)下載。安裝後確認版本：

```powershell
node --version
```

### 2. 安裝套件

```powershell
npm install
```

### 3. 建立設定檔

```powershell
Copy-Item .env.example .env
```

用文字編輯器打開 `.env`，填寫這兩項：

| 設定             | 說明                             |
| :--------------- | :------------------------------- |
| `ADMIN_PASSWORD` | 後台的登入密碼，至少 8 個字元    |
| `JWT_SECRET`     | 登入用的隨機字串，至少 32 個字元 |

`JWT_SECRET` 可以用這個指令產生，再把結果貼上：

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`.env` 不會上傳到 GitHub，請不要把內容給別人。

### 4. 匯入中文標題與平台資料

```powershell
npm run import:data
```

### 5. 啟動網站

```powershell
npm run dev
```

- 前台：<http://localhost:5173>
- 後台：<http://localhost:5173/admin>

要停止網站，請在同一個視窗按 `Ctrl + C`。修改 `.env` 後要重新啟動才會生效。

## 常用指令

| 指令                      | 用途                                     |
| :------------------------ | :--------------------------------------- |
| `npm run dev`             | 啟動前台、後台與 API                     |
| `npm run import:data`     | 更新中文標題與平台 ID，不會蓋掉人工資料  |
| `npm run lint:fix`        | 檢查程式，並自動修正可以修正的問題       |
| `npm run format`          | 統一程式碼排版                           |
| `npm run build`           | 建置前端，產生 `frontend/dist/`          |
| `npm run seed:demo`       | 寫入標明【測試】的下架資料，方便開發畫面 |
| `npm run seed:demo:clear` | 清除上面的測試資料                       |

## 資料夾

```text
frontend/   前台與後台的畫面（Vue 3）
backend/    API 與資料庫（Express、SQLite）
```

開發時，瀏覽器只會連到前端；前端再把 `/api` 開頭的請求轉給後端。

## 備份與還原

所有資料都在 `backend/db/anitw.db`。

| 備份方式           | 內容                     | 用途                  |
| :----------------- | :----------------------- | :-------------------- |
| 複製 `anitw.db`    | 全部資料                 | 可以直接還原          |
| 後台「匯出 JSON」  | 自己填寫的資料與平台規則 | 留存與查看            |
| `backend/backups/` | 全部資料                 | 每次套用 CSV 前的備份 |

複製 `anitw.db` 之前要先停止網站，否則最新的修改可能還沒寫進檔案。

**還原資料庫：**

1. 停止網站。
2. 把目前 `backend/db/` 裡的 `anitw.db`、`anitw.db-wal`、`anitw.db-shm` 移到其他地方保留。後兩個檔案不一定存在。
3. 把備份檔複製到 `backend/db/`，並改名為 `anitw.db`。
4. 重新啟動網站。

目前沒有「匯入 JSON」的功能，所以 JSON 不能一鍵還原。

## 常見問題

**後台顯示還沒設定密碼**
檢查 `.env` 的 `ADMIN_PASSWORD` 和 `JWT_SECRET` 長度是否足夠，然後重新啟動網站。

**啟動時說連接埠 3000 或 5173 被使用**
通常是網站已經在另一個視窗啟動。如果 3000 被其他程式使用，可以修改 `.env` 的 `BACKEND_PORT`。

**動畫清單載入失敗**
AniList 有請求次數限制，等一分鐘再試。看過的資料會暫存，不會每次都重新請求。

**首頁沒有中文標題或平台**
確認執行過 `npm run import:data`。還是沒有的作品，可以到後台的「待補清單」補上。

**上傳 CSV 說不是 UTF-8**
在 Excel 另存新檔時，選擇「CSV UTF-8（逗號分隔）」。

## 上線前要注意

目前的設定適合在自己的電腦使用，還沒有設定正式主機。公開上線前至少要處理：

- 使用 HTTPS，並設定正式主機如何提供前端檔案與轉送 `/api`。
- 如果前面有 Nginx 這類代理伺服器，要設定 Express 的 `trust proxy`，否則所有訪客會共用回報次數。
- 確認 AniList 的使用條款；要放廣告或營利時特別重要。

## 資料來源

- [AniList](https://anilist.co)：動畫資訊、評分、人氣與封面
- [Bangumi](https://bangumi.tv)：中文簡介與評分
- [bangumi-data](https://github.com/bangumi-data/bangumi-data)：中文標題與平台 ID，採用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hant) 授權，本站經過篩選、繁簡轉換與人工修正

作品的圖片與文字版權屬於原權利人。
