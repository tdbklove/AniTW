# 動畫情報與台灣正版導流網站 — Claude Code 專案規劃書（CLAUDE.md）

> **給 Claude Code 的核心指示**：這是一份為「新手工程師」設計的**前台＋後台**全端網站開發規範。你產出的所有程式碼都必須**簡單易懂、模組拆解清楚、禁止過度工程化**，前後端統一使用 **JavaScript（不使用 TypeScript）**，並且在關鍵邏輯與函式上方附上**詳細的繁體中文註解**，讓初學者看得懂「為什麼這樣寫」與「資料怎麼流動」。

---

## 1. 專案總覽

- **專案名稱**：AniTW（暫定，動畫情報與正版中文平台導流站）
- **核心目標**：
  1. 顯示歷年到當季（春／夏／秋／冬）的日本動畫資訊。
  2. 提供動畫介紹、製作資訊、評分與人氣排行。
  3. 整理並提供**台灣可正版觀看**的中文串流平台連結，不收錄只有港澳或必須跨區才能看的連結（涵蓋巴哈姆特動畫瘋、bilibili 港澳台正版區、Netflix、Disney+、木棉花／羚邦 YouTube 等，**僅做合法導流，不提供任何影片播放或盜版資源**）。
  4. 提供 **「URL 拼接規則＋各平台動畫 ID」** 機制：先從開源資料 `bangumi-data` 批次匯入已知平台 ID，缺漏或錯誤處再由後台人工補充修正；未來平台改網址格式時，只要改一次規則，全站連結自動更新。
  5. 提供**「下架倒數專區」**：提醒訪客哪些正版平台的作品即將授權到期，並在後台集中放置「各平台下架公告來源連結」，方便站長點進查看並手動發布站內倒數提醒。
  6. 解決台／陸譯名差異（如「間諜家家酒」vs「間諜過家家」）：後台搜尋提供**部分關鍵字模糊比對＋自動提醒下拉選單＋別名表（`anime_aliases`）**，輸入「間諜」即可列出所有含關鍵字的候選動畫。
- **目標使用者**：
  - **前台訪客**：查詢「這季／過去有哪些動畫」、「人氣排行」、「去哪個正版平台看」、「哪些動畫快下架要趕快補完」。
  - **後台站長（你）**：維護各平台 URL 拼接規則與下架公告連結、補充／修正各平台動畫 ID、發布下架倒數提醒、人工覆蓋繁中標題／別名／簡介。
- **第一版（MVP）範圍**：
  - **要做**：前台情報站（含下架倒數專區與資料錯誤回報）＋簡易管理後台（含 CSV 批次修改）＋後端 API＋SQLite 本地資料庫＋AniList／Bangumi API 整合＋`bangumi-data` 匯入（繁中標題與平台 ID）＋響應式介面（電腦＋手機）。
  - **暫不做**：一般會員註冊系統、前台留言區、自動爬蟲抓取各平台授權／下架公告、多角色權限系統（後台只需要「站長單一帳號」即可）。

---

## 2. 技術棧與強制規範

| 層級 | 選用技術 | 選擇原因（給新手看） |
| :--- | :--- | :--- |
| **前端框架** | **Vue 3**（Composition API `<script setup>`） | 語法乾淨、中文資源多，前台與後台共用同一個 Vue 專案 |
| **程式語言** | **JavaScript（ES6+，不使用 TypeScript）** | 前後端都用 JS，只需學一套語言，降低入門門檻 |
| **建置工具** | **Vite** | 啟動極快、可設定 `proxy` 輕鬆把 `/api` 轉給後端 |
| **路由管理** | **Vue Router 5（內建檔案路由，使用 `vue-router/vite`）** | 只要在 `src/pages/` 新增 `.vue` 檔就自動產生網址，不用手動維護一長串路由表 |
| **樣式框架** | **Bootstrap 5**（＋ Bootstrap Icons） | 內建卡片、表格、表單、Modal、倒數徽章，非常適合情報站與管理後台 |
| **後端框架** | **Node.js + Express** | 最容易上手的 JS 後端框架，同時可當 Bangumi／AniList API 代理伺服器 |
| **資料庫** | **SQLite**（使用 `better-sqlite3`） | 只需要一個 `.db` 檔案，免安裝資料庫伺服器，備份只要複製檔案 |
| **後台驗證** | **簡易單一管理員密碼（`.env`）＋ Token / Session** | 讓只有站長本人能修改後台資料，邏輯簡單好懂 |
| **開發輔助** | `concurrently` | 讓新手在根目錄下一個 `npm run dev` 就能同時啟動前後端 |
| **中文標題與平台 ID 資料** | **`bangumi-data`**（開源 JSON，授權 CC BY 4.0） | 內含台灣譯名、AniList ID 與各正版平台 ID，匯入一次就能補齊大量資料 |
| **CSV 讀寫** | `csv-parse`、`csv-stringify` | 正確處理內容中的逗號、引號與換行，不要自己用 `split(',')` 拆 |
| **繁簡轉換（建議安裝）** | `opencc-js` | 把 Bangumi 簡體中文轉為繁體，並讓搜尋同時相容繁體與簡體關鍵字 |

**強制開發規則（請 Claude Code 嚴格遵守）**：
1. 前後端一律使用 **`.js` 與 `.vue`**，禁止生成 `.ts`、`.tsx` 或 `.d.ts` 檔案（`vue-router/vite` 的 `VueRouter()` 必須設定 `dts: false`；**不要安裝已棄用的 `unplugin-vue-router`**）。
2. 所有 Vue 元件統一使用 **`<script setup>`** 寫法。
3. 前端路由**強制使用檔案路由**（`src/pages/`）：禁止手動在 `router/index.js` 手寫每個頁面的 `path` 與 `component` 對應，統一由 `vue-router/auto-routes` 自動匯入。
4. 樣式優先使用 **Bootstrap 5 Class**（如 `container`、`row`、`card`、`table`、`form-control`、`badge`、`list-group`），只有必要微調才寫少量 `<style scoped>`。
5. 目前的共用邏輯放進 `src/composables/`，**第一版不需要 Pinia**。日後新增「很多頁面要共用同一份資料」的功能（例如會員登入、想看清單同步到伺服器）時，可以加入 Pinia，但只用來存放共用資料；載入流程、無限捲動等各頁獨立的邏輯仍維持 composables。
6. 所有外連到正版平台或公告頁面的 `<a>` 標籤都要加上 `target="_blank" rel="noopener noreferrer"`，確保瀏覽安全。
7. 後端寫入資料庫的 SQL 查詢一律使用**參數化查詢（Prepared Statements）**，避免 SQL Injection。
8. **過濾成人向作品**：AniList GraphQL 所有公開列表與搜尋查詢，預設都要加上 **`isAdult: false`**，避免 R18 作品出現在首頁或排行榜。
9. **資料庫初始化冪等性**：`seedPlatforms.js` 寫入預設平台時必須使用 **`INSERT OR IGNORE`**，確保重複重啟伺服器不會報錯或塞入重複資料。
10. **匯入只收正版平台**：`bangumi-data` 也收錄 BT 與盜版站（如 `dmhy`、`mikan`、`bangumi_moe`、`acgnx`），匯入時必須用**白名單**，只收 5.3 節列出的平台，禁止整包匯入。
11. **時間一律存台灣時區**：`expire_at` 固定存成含時區的格式，例如 `2026-12-31T23:59:00+08:00`，避免部署到國外主機後倒數差 8 小時。
12. **程式碼風格**：統一使用 ESLint＋Prettier（每行 100 字、不加分號、單引號）。每個階段完成前執行 `npm run lint:fix`，並確認 `npm run lint` 沒有錯誤。`eslint.config.js` 的 Prettier 設定必須放在最後，才能關掉互相衝突的排版規則。

---

## 3. 建議資料夾結構（前後端同一個專案，方便管理）

```text
anime-tw-guide/
├── CLAUDE.md                        # 本專案規劃書（Claude Code 會自動讀取）
├── README.md                        # 新手啟動教學、備份還原與常見問題
├── .gitignore                       # 必須忽略 node_modules/、.env、*.db、dist/、backend/backups/
├── .npmrc                           # 關閉安裝腳本，避免 better-sqlite3 多跑一次編譯而失敗
├── .env.example                     # 環境變數範例（後台密碼、連接埠、Bangumi UA）
├── package.json                     # 根目錄指令（用 concurrently 同時啟動前後端）
├── eslint.config.js                # ESLint 規則（找錯誤，並整合 Prettier）
├── .prettierrc                     # Prettier 排版規則
├── .prettierignore                 # 不需要排版的檔案
│
├── frontend/                        # 【前端】Vue 3 + Bootstrap 5（前台＋後台）
│   ├── index.html                   # 網站入口 HTML（lang="zh-Hant-TW"）
│   ├── vite.config.js               # 設定 vue-router/vite（放在 vue() 之前）與 /api proxy
│   └── src/
│       ├── main.js                  # Vue 啟動點（載入 Bootstrap 5 CSS/JS）
│       ├── App.vue                  # 根元件（依是否為 /admin 路徑切換前台或後台外框）
│       ├── router/
│       │   └── index.js             # 匯入自動產生的檔案路由＋設定後台登入守衛
│       ├── services/
│       │   ├── apiClient.js         # 統一用 fetch 呼叫我們自己的後端 /api/...
│       │   ├── adminApi.js          # 後台 API 請求（自動帶 Token，過期就回登入頁）
│       │   └── adminSession.js      # 儲存與清除登入 Token
│       ├── utils/
│       │   ├── seasonHelper.js      # 計算目前季度、產生歷年年份/季節選單
│       │   ├── textHelper.js        # 過濾 HTML 標籤、格式化評分與日期
│       │   ├── urlHelper.js         # 直接共用後端的 URL 拼接函式（後台預覽用）
│       │   ├── countdownHelper.js   # 計算距離下架剩餘幾天／小時與徽章顏色
│       │   └── adminHelper.js       # 後台的文字對照與時間轉換
│       ├── components/              # 前後台可共用元件
│       │   ├── Navbar.vue           # 前台頂部導覽列（含「下架倒數」入口）＋搜尋框
│       │   ├── Footer.vue           # 前台頁尾（API 來源與正版導流聲明）
│       │   ├── AnimeCard.vue        # 動畫卡片（封面、標題、AniList 評分、平台標籤）
│       │   ├── AnimeAutocomplete.vue# 【關鍵元件】模糊關鍵字自動提醒下拉選單
│       │   ├── SeasonSelector.vue   # 年份＋季度篩選器
│       │   ├── PlatformButtons.vue  # 正版觀看平台導流按鈕組（含到期提示）
│       │   ├── ReportModal.vue      # 資料錯誤回報表單（動畫詳情頁使用）
│       │   ├── ExpiringBadge.vue    # 下架倒數徽章（例：剩 3 天／今天下架）
│       │   ├── AnimeGrid.vue        # 動畫卡片的響應式排列
│       │   ├── CoverImage.vue       # 固定比例封面，破圖時顯示替代圖示
│       │   ├── ExpiringList.vue     # 下架清單（首頁與專區共用）
│       │   ├── WatchlistButton.vue  # 加入／移出想看清單
│       │   ├── ErrorMessage.vue     # 載入失敗提示與重新載入按鈕
│       │   ├── InfiniteScroll.vue   # 無限捲動，快到底部時通知頁面載入下一頁
│       │   ├── LoadingSpinner.vue   # 載入中轉圈動畫
│       │   ├── MagazineCover.vue    # 首頁雜誌風主視覺：大字「秋番」＋第一名海報（滾動視差）
│       │   ├── PosterRail.vue       # 橫向滑動的海報列（首頁人氣排行）
│       │   ├── ScheduleItem.vue     # 節目表的一格（首頁「今天播出」與節目表頁面共用）
│       │   ├── AnimeSummary.vue     # 後台列表的動畫資訊（封面、標題、類型、年份）
│       │   ├── LinkForm.vue         # 後台平台連結表單（可貼網址、即時預覽）
│       │   └── ActionMessage.vue    # 後台動作的成功／失敗訊息
│       ├── composables/             # 頁面共用的資料流程
│       │   ├── useApiData.js        # 載入中、成功、失敗的共用流程
│       │   ├── usePagedAnime.js     # 無限捲動的分頁載入，按上一頁回來時恢復清單
│       │   ├── useRouteWatch.js     # 網址條件改變時重新載入
│       │   ├── usePageTitle.js      # 瀏覽器分頁標題
│       │   ├── useParallax.js       # 滾動視差，把捲動距離寫進 CSS 變數 --parallax
│       │   ├── useWatchlist.js      # 想看清單（localStorage）
│       │   └── useAdminAction.js    # 後台按鈕的送出流程（儲存中、成功、失敗）
│       └── pages/                   # 【檔案路由資料夾】檔名直接決定網址！
│           ├── index.vue            # /               → 首頁（當季新番＋即將下架區塊）
│           ├── schedule.vue         # /schedule       → 每日追番節目表
│           ├── archive.vue          # /archive        → 歷年／每季動畫總覽
│           ├── ranking.vue          # /ranking        → 人氣排行榜
│           ├── expiring.vue         # /expiring       → 下架倒數專區
│           ├── watchlist.vue        # /watchlist      → 我的想看清單（localStorage）
│           ├── search.vue           # /search?q=      → 搜尋結果
│           ├── anime/
│           │   └── [id].vue         # /anime/:id      → 動畫詳情頁（動態參數 id）
│           ├── admin-login.vue      # /admin-login    → 站長登入頁（不套用後台外框）
│           ├── admin.vue            # /admin          → 後台共用外框（側邊選單＋<RouterView />）
│           ├── admin/
│           │   ├── index.vue        # /admin          → 後台總覽（統計與即將到期提醒）
│           │   ├── todo.vue         # /admin/todo     → 待補清單（程式自動篩出需要人工處理的動畫）
│           │   ├── reports.vue      # /admin/reports  → 處理訪客回報的資料錯誤
│           │   ├── anime.vue        # /admin/anime    → 搜尋匯入動畫／填寫平台 ID／維護別名
│           │   ├── expiring.vue     # /admin/expiring → 發布下架倒數＋各平台公告來源連結
│           │   ├── csv.vue          # /admin/csv      → 下載 CSV 報表、上傳預覽與批次更新
│           │   └── platforms.vue    # /admin/platforms→ 維護平台字典、URL 拼接規則與公告連結
│           └── [...path].vue        # 找不到網址時顯示的 404 頁面
│
└── backend/                         # 【後端】Node.js + Express + SQLite
    ├── server.js                    # Express 伺服器啟動點
    ├── db/
    │   ├── database.js              # SQLite 連線與自動建表邏輯
    │   └── seedPlatforms.js         # 使用 INSERT OR IGNORE 寫入台灣正版平台與拼接範本
    │   ├── removeRegions.js         # 把舊資料庫的台港澳欄位轉換成「台灣可看」（會先自動備份）
    ├── scripts/
    │   ├── importBangumiData.js     # 匯入繁中標題與白名單平台 ID（npm run import:data）
    │   └── seedDemo.js              # 寫入／清除標明【測試】的下架資料（開發用）
    ├── middleware/
    │   ├── auth.js                  # 檢查後台管理員登入 Token
    │   └── rateLimiter.js           # 限制回報與登入次數，避免洗版與猜密碼
    ├── utils/
    │   ├── urlBuilder.js            # URL 自動拼接＋從外部網址反解析 platform external_id
    │   ├── validators.js            # 共用的資料檢查規則（平台 ID、整數、選項）
    │   ├── httpError.js             # 建立可以顯示給使用者的錯誤
    │   ├── chineseConverter.js      # 繁簡轉換與搜尋關鍵字組合
    │   ├── timeHelper.js            # 台灣時間格式與目前季度
    │   └── textCleaner.js           # 把 AniList 簡介的 HTML 轉成純文字
    ├── services/
    │   ├── anilistProxy.js          # 代理呼叫 AniList GraphQL（含 isAdult: false 與 SQLite 快取）
    │   ├── apiCache.js              # 外部 API 快取（存在 api_cache 表）
    │   ├── animeData.js             # 整合本地資料，產生卡片、平台連結與下架清單
    │   ├── reportService.js         # 檢查、儲存與合併訪客回報
    │   ├── adminAnimeService.js     # 後台動畫搜尋、人工覆蓋資料與別名
    │   ├── linkService.js           # 後台平台連結與下架時間
    │   ├── platformService.js       # 後台平台規則
    │   ├── todoService.js           # 找出需要人工補資料的動畫
    │   ├── exportService.js         # 產生人工資料的 JSON 備份
    │   ├── csvService.js            # 產生 CSV、檢查上傳內容、比對差異與批次寫入
    │   └── bangumiProxy.js          # 代理呼叫 Bangumi REST（自動帶 User-Agent）
    └── routes/
        ├── animeRoutes.js           # 前台公開 API（季番、排行、詳情、下架倒數清單）
        └── adminRoutes.js           # 後台專用 API（登入、模糊關鍵字建議、平台規則、下架發布）
```

### 3.1 檔案路由規則速查表（給新手對照）

| 檔案路徑（`frontend/src/pages/` 底下） | 自動產生的網址 | 用途 |
| :--- | :--- | :--- |
| `index.vue` | `/` | 前台首頁（含「即將下架」預覽列） |
| `schedule.vue` | `/schedule` | **每日追番節目表**（本週週一到週日） |
| `archive.vue` | `/archive` | 歷年／每季動畫總覽 |
| `ranking.vue` | `/ranking` | 人氣排行榜 |
| `expiring.vue` | `/expiring` | **下架倒數專區**（依到期日由近到遠排序） |
| `watchlist.vue` | `/watchlist` | 我的想看清單 |
| `search.vue` | `/search?q=關鍵字` | 搜尋結果頁（由導覽列搜尋框前往） |
| `anime/[id].vue` | `/anime/154587` | 動畫詳情頁（用 `route.params.id` 讀取） |
| `admin-login.vue` | `/admin-login` | 後台登入頁（獨立頁，不顯示後台側邊欄） |
| `admin.vue` ＋ `admin/index.vue` | `/admin` | 後台外框＋總覽（巢狀路由） |
| `admin.vue` ＋ `admin/todo.vue` | `/admin/todo` | **後台待補清單**（自動篩出缺資料的動畫） |
| `admin.vue` ＋ `admin/reports.vue` | `/admin/reports` | **後台訪客回報處理** |
| `admin.vue` ＋ `admin/anime.vue` | `/admin/anime` | 後台動畫、別名與各平台 ID 管理 |
| `admin.vue` ＋ `admin/expiring.vue` | `/admin/expiring` | **後台下架倒數發布＋各平台公告來源連結** |
| `admin.vue` ＋ `admin/csv.vue` | `/admin/csv` | **後台 CSV 批次修改** |
| `admin.vue` ＋ `admin/platforms.vue` | `/admin/platforms` | 後台平台字典、URL 拼接規則與公告連結維護 |
| `[...path].vue` | 其他不存在網址 | 404 錯誤提示頁 |

> **後台登入守衛寫法提示（`frontend/src/router/index.js`）**：只需使用 `router.beforeEach`，判斷若 `to.path.startsWith('/admin')` 且 `to.path !== '/admin-login'`、同時沒有登入 Token，就自動導向 `/admin-login`。

---

## 4. 前台與後台功能規劃

### 4.1 前台頁面（一般訪客）
- **首頁（`pages/index.vue`）**：自動判斷當季新番（1–3 月 `WINTER`、4–6 月 `SPRING`、7–9 月 `SUMMER`、10–12 月 `FALL`），由上到下依序是：
  1. **雜誌風主視覺**：超大季節字＋本季第一名的海報，捲動時有視差效果。只放第一名，因為每部作品的橫幅圖大小與構圖不一，不容易每季都找到合適的圖。
  2. **本季人氣排行**：可左右滑動的海報列，共 10 部。
  3. **台灣現在就能看**：一般卡片排列，不使用橫向捲動，最多 12 部。
  4. **今天播出**：今天人氣最高的 8 部，依播出時間排列，可前往完整節目表。
  5. **即將下架提醒**（最接近到期的 4 部）、站長精選與最近四季。
- **每日節目表（`pages/schedule.vue`）**：
  - 顯示本週（台灣時間週一到週日）播出的集數；電腦版七天並排，手機與平板一次看一天。
  - 可依平台篩選，或「只看想看清單」。
  - 時間來自 AniList 的日本播出時間，畫面必須註明「各平台的上架時間可能比較晚」。
  - 不列出收藏人數低於 1,000 的短片（`MIN_POPULARITY_FOR_SCHEDULE`），但台灣已有平台的作品一律列出。
  - 這支查詢無法直接加 `isAdult: false`，所以改為取得 `isAdult` 後在後端排除，並且只留日本動畫。
- **下架倒數專區（`pages/expiring.vue`）**：
  - 列出所有 `is_available = 1` 且有填寫 `expire_at`（尚未過期超過 1 天）的作品，**依到期時間由近到遠排序**。
  - 提供平台篩選；只列出已確認台灣可看的連結。
  - 使用 `ExpiringBadge.vue`：`<= 3` 天紅色 `text-bg-danger`、`4–14` 天黃色 `text-bg-warning`、`>= 15` 天藍色 `text-bg-info`（前台色碼依 4.5 節）。
  - 底部註明：「授權期限與續約狀況可能隨時變動，實際下架時間請以各平台官方公告為準。」
- **歷年／每季動畫總覽（`pages/archive.vue`）**：切換年份（1990～今年）、季度、排序（人氣／評分／趨勢），捲到底部時自動載入下一頁（排行榜也是），載入失敗時停下來並顯示重試按鈕。
- **人氣排行榜（`pages/ranking.vue`）**：用 Bootstrap `nav-tabs` 切換「本季人氣榜」「歷年總人氣榜」「歷年高評分榜」，排序與顯示方式依 4.1.1 節。
- **動畫詳情頁（`pages/anime/[id].vue`）**：雙站評分並列（依 4.1.1 節標示來源）、標題／簡介（標題優先順序：**後台人工覆蓋 ＞ `bangumi-data` 繁中 ＞ Bangumi 簡轉繁 ＞ AniList 預設**；簡介則為**後台人工覆蓋 ＞ Bangumi 簡轉繁 ＞ AniList 預設**）與正版導流按鈕（含下架倒數徽章）。
- **列表頁的中文標題**：首頁、總覽與排行的卡片只查本地資料庫（後台覆蓋 ＞ `bangumi-data` 繁中 ＞ `bangumi-data` 簡中轉繁），查不到就顯示日文原名。**禁止為了列表逐部呼叫 Bangumi API**，否則會很慢又容易被限流。
- **我的想看清單（`pages/watchlist.vue`）**：存在瀏覽器 `localStorage`，訪客不需登入即可收藏。

#### 4.1.1 評分與排行規則（避免「分數高卻排在後面」的混淆）
**原則：排序用哪個來源，就顯示哪個來源的數字。**

| 位置 | 排序依據 | 顯示的數字 |
| :--- | :--- | :--- |
| 首頁、歷年總覽、想看清單的卡片 | AniList | 只顯示 AniList 評分 |
| 人氣榜（本季／歷年） | AniList 收藏人數（`popularity`） | 主要顯示收藏人數，並註明「依 AniList 收藏人數排序」 |
| 歷年高評分榜 | AniList 評分（`averageScore`） | 主要顯示評分，並註明「依 AniList 評分排序」 |
| 動畫詳情頁 | 不排序 | AniList 與 Bangumi 並列，各自標明來源與滿分，例如「AniList 82／100」「Bangumi 8.1／10」 |

- Bangumi 評分**只出現在詳情頁**，不可用在卡片或排行榜。
- 兩站分數**不可平均或合併**，因為滿分與評分族群都不同。
- 高評分榜加上最低收藏人數 `popularity_greater: 10000`，避免很少人看的作品衝到前面；這個數字寫成常數，方便日後調整。
- 沒有評分時（例如尚未開播）顯示「尚無評分」，不可顯示 0 分。
- 「Bangumi 評分榜」第一版不做，日後可加成獨立分頁，不與現有排行混排。

#### 4.1.2 資料錯誤回報（`ReportModal.vue`）
**目的**：訪客發現資料有誤時可以通知站長。回報**只有站長看得到**，不是公開留言，也**不會自動修改任何資料**。

- **入口**：動畫詳情頁的「回報資料錯誤」按鈕，以及每個平台按鈕旁的「連結有問題」小連結；點開回報表單（使用瀏覽器內建 `<dialog>`，外觀沿用 Bootstrap Modal 樣式），自動帶入該動畫與平台，訪客不必自己填。
- **免登入，以點選為主，沒有自由填寫的文字欄**。先選問題類型，再依類型顯示對應欄位：

| 問題類型 | 代碼 `report_type` | 訪客要填的內容 |
| :--- | :--- | :--- |
| 連結打不開或連錯作品 | `link_broken` | 不用填 |
| 平台已下架 | `removed` | 不用填 |
| 平台 ID 有誤 | `wrong_id` | 輸入正確 ID（必填，**表單唯一的輸入框**） |
| 有平台沒列出 | `missing_platform` | 從下拉選單選平台（必選） |
| 台灣無法觀看 | `tw_unavailable` | 不用填 |
| 作品資料有誤 | `info` | 選擇哪一項有誤：標題／簡介／封面／播出時間 |

- `link_broken`、`removed`、`wrong_id`、`tw_unavailable`、`missing_platform` 必須指定平台；從平台按鈕進入時自動帶入，否則由下拉選單選擇。`info` 不需要平台。
- **正確 ID 的輸入規則**：只允許**半形英文、數字、`-`、`_`，長度 1–64 字**，規則為 `/^[A-Za-z0-9_-]{1,64}$/`。保留 `-` 與 `_` 是因為 YouTube 播放清單與 Disney+ 的 ID 會用到。中文、空白、完整網址與其他符號一律不通過。
- **前端檢查（讓訪客立即知道哪裡錯）**：不合格時顯示紅字「只能輸入英文、數字、- 和 _」並停用「送出」按鈕；**不要默默刪除使用者輸入的字**，也要避免中文輸入法組字途中就跳出錯誤。
- **後端檢查（真正的防線）**：前端檢查可以被繞過，所以後端必須用同一套規則重新檢查，任何一項不通過就回傳 HTTP `400`，不寫入資料庫：
  - `report_type` 與作品資料項目都必須在允許清單內。
  - 動畫 ID 必須是正整數，且已存在於 `anime` 主表；不可為了驗證回報而呼叫外部 API。
  - 平台 ID 必須存在且啟用中。
  - 欄位必須是預期的型別（例如 ID 必須是字串），出現該類型不該有的欄位就拒絕。
  - 請求內容上限 2 KB。
- **防範資料庫攻擊（SQL Injection）**：所有 SQL 一律用參數化查詢（`?`），**禁止把使用者輸入用字串拼進 SQL**。字元檢查只是額外保護，不能取代參數化查詢。資料表再加上 `CHECK` 當最後一道防線。
- **防範惡意網頁內容（XSS）**：回報內容一律用 Vue 的 `{{ }}` 當純文字顯示，禁止使用 `v-html`。
- **錯誤訊息不洩漏內部資訊**：只回傳簡單的繁中訊息，SQL 錯誤與程式堆疊只記在伺服器。
- **防止洗版**：
  - 同一 IP 每 10 分鐘最多 5 筆，只在記憶體暫時計數，超過回傳 HTTP `429`。
  - 加一個訪客看不見的欄位（honeypot），有內容就視為機器人，不寫入資料庫。
  - 同一動畫、平台、問題類型的未處理回報最多存 20 筆，超過就不再寫入，後台顯示「20+」。
- **不收集個資**：不要求姓名或 Email，資料庫也不存 IP。送出後只顯示「已收到，謝謝你的回報」。

### 4.2 後台模糊關鍵字自動提醒（`AnimeAutocomplete.vue`）
為了解決台／陸／日譯名不一致（例如平台寫「**間諜家家酒**」，站內收錄「**間諜過家家**」），後台所有需要挑選動畫的地方（`admin/anime.vue`、`admin/expiring.vue`）統一使用共用元件 `AnimeAutocomplete.vue`：
- **部分關鍵字即時比對**：輸入「間諜」2 個字以上，立即出現下拉選單（Bootstrap `list-group`），列出所有標題／別名／日文原名／英文名**包含該關鍵字**的候選動畫。
- **下拉選項資訊清楚**：每筆候選同時顯示「**封面小圖＋繁中標題＋別名＋日文原名＋格式徽章（`TV` / `MOVIE` / `OVA`）＋播出年份＋AniList ID**」，避免同一系列不同季或劇場版選錯部。
- **防抖（Debounce 300ms）＋注音組字保護**：監聽 `compositionstart` / `compositionend`，等中文輸入法選字完成後停頓 300ms 才送出查詢，既流暢又不會浪費 API 額度。
- **多來源合併查詢（`GET /api/admin/anime/suggest?q=`）**：
  1. 先用 SQLite `LIKE '%關鍵字%'` 搜尋本地 `anime`（日文／英文／繁中／簡中標題）、`anime_overrides`（人工標題）與 `anime_aliases`（別名）— 速度最快，且能命中站長自訂的台灣譯名別名！
  2. 同步視需要補查 **Bangumi 中文搜尋** 與 **AniList 搜尋**，並用 `opencc-js` 統一繁簡字（打繁體「間諜」也能找到簡體「间谍」）。
  3. 依 `anilist_id` 合併去重，優先顯示「本地已收錄（附『已維護』徽章）」的結果。
- **順手補強別名**：在 `admin/anime.vue` 編輯動畫時，提供 **`aliases`（其他常用譯名／別名）** 輸入框（例：`間諜家家酒,間諜過家家,SPY×FAMILY`），補一次後未來打任何譯名都能秒搜！輸入時可用逗號分隔，**後端會拆開、去除空白與重複後，逐筆存進 `anime_aliases`**。

### 4.3 後台其他管理頁面（站長專用，`/admin`）
- **站長登入（`pages/admin-login.vue`）**：輸入 `.env` 設定的管理密碼，取得 Token 登入後台。
- **後台總覽（`pages/admin/index.vue`）**：顯示已維護動畫數、正版連結數、14 天內即將下架筆數、**本季待補筆數（點擊前往待補清單）**、**未處理回報筆數（點擊前往回報處理）**，以及「匯出 JSON 備份」按鈕。
- **下架倒數發布與來源管理（`pages/admin/expiring.vue`）**：
  - 上半部「**各平台下架公告來源清單**」：一鍵新分頁打開各平台的官方公告／粉專／到期整理文。
  - 下半部「**發布／管理下架倒數提醒**」：使用 **`AnimeAutocomplete.vue`** 模糊搜尋目標動畫 → 選擇平台 → 設定 `expire_at` 與 `expire_note`；列表提供一鍵「**已下架（關閉連結）**」與「**取消下架（已續約）**」按鈕。
- **動畫與各平台 ID 管理（`pages/admin/anime.vue`）**：
  - 使用 **`AnimeAutocomplete.vue`** 搜尋動畫（也支援直接貼 AniList ID）。
  - 人工覆蓋繁中標題、`aliases` 別名、繁中簡介、Bangumi ID、是否首頁精選。
  - 管理正版平台連結（URL 拼接模式）：填寫 `external_id` 即時預覽網址＋點開測試、顯示資料來源標記（`manual` / `bangumi-data`）、另列出 AniList `externalLinks` 供參考、可展開填寫例外 `custom_url`、是否已確認台灣可看、觀看模式與到期日。
- **平台字典與 URL 拼接規則管理（`pages/admin/platforms.vue`）**：維護 `watch_url_template`（含 `{id}`）、`id_hint`、`search_url_template`（含 `{keyword}`）、`notice_url`、`notice_note`，並附即時測試拼接器。

#### 4.3.1 待補清單（`pages/admin/todo.vue`）
**目的**：程式自動找出需要人工處理的動畫，站長不必自己逐部檢查。

**運作流程**：取得 AniList 的動畫清單 → 逐部比對本地資料庫 → 符合下列任一問題就列出 → 站長補完存檔後，該問題自動消失。

| 問題標籤 | 程式的判斷條件 | 站長要做的事 |
| :--- | :--- | :--- |
| 缺繁中標題 | `anime_overrides.title_zh` 與 `anime.title_zh_hant` 都沒有值 | 補標題 |
| 缺台灣平台 | 沒有任何可用的台灣連結，也沒有台灣待確認的連結 | 補平台，或按「確認台灣無正版」 |
| 台灣待確認 | 有上架中、未過期，但 `is_tw_confirmed = 0` 的連結（即使已有其他平台可看也要列出） | 打開連結查證，按「台灣可看」或「台灣不能看」 |
| 連結已過期 | `expire_at` 已過，但仍為上架中 | 標記已下架或更新到期日 |
| 需要複查 | 標記「台灣無正版」已滿 90 天 | 再查一次 |

- **「可用的台灣連結」定義**：`is_tw_confirmed = 1`、`is_available = 1`，平台啟用中，且尚未過期。
- **平台狀態要區分「沒查過」與「查過真的沒有」**：

| 狀態 | 前台顯示 |
| :--- | :--- |
| 有可用的台灣連結（永遠優先，即使曾標記無正版） | 平台按鈕 |
| 已標記台灣無正版（`no_tw_platform_confirmed_at` 有日期） | 「目前台灣沒有已知的正版平台」 |
| 其他（尚未確認，包含只有待確認連結的動畫） | 「平台資料整理中」 |

- **待確認的連結只在後台出現**，前台的卡片、詳情頁、下架專區與公開 API 都不可包含。按「台灣可看」後立即顯示在前台；按「台灣不能看」則設為 `is_available = 0`，保留紀錄，避免下次匯入又出現。
- **檢查範圍**：分「單一季度」（預設本季）與「歷年人氣前 100 部」兩個分頁，每頁檢查 50 部，用「上一頁／下一頁」切換，頁碼放在網址，不檢查全部歷年動畫，避免清單過長與 AniList 限流。
- **畫面**：依人氣排序，可用問題標籤篩選；每列有「編輯」（前往 `/admin/anime` 並帶入該動畫）與「確認台灣無正版」按鈕，上方顯示進度，例如「已完成 22／50」。
- **協助查證**：每列提供各平台的站內搜尋連結（用 `search_url_template` 產生），點開就能查有沒有這部。
- **程式的限制**：程式只能判斷「我們的資料庫缺什麼」，無法自動得知平台實際上有沒有上架，也無法發現已填寫但內容錯誤的資料，最後仍由站長確認。

#### 4.3.2 訪客回報處理（`pages/admin/reports.vue`）
- **列表**：預設顯示未處理的回報，可切換已處理／不需處理。同一部動畫、同一平台、同一問題類型**合併成一列並顯示回報次數**，次數多的排前面。
- **處理流程**：看回報 → 點「前往修正」（開啟 `/admin/anime` 並帶入該動畫）→ 自行查證並修改 → 回來按「已處理」；若回報不正確，按「不需處理」。合併的一列會一次更新全部回報。
- **訪客建議的 ID 只供參考**：不同建議值分別列出並計次，可按「帶入編輯」填進表單預覽網址，但**一定要站長查證後按儲存才會生效**。
- **與待補清單的分工**：待補清單由程式找出「缺少」的資料；訪客回報補足程式看不出來的「填錯」資料。

#### 4.3.3 CSV 批次修改（`pages/admin/csv.vue`）
**目的**：下載報表 → 用 Excel 填寫 → 上傳 → 確認差異 → 一次更新多筆資料。待補清單也提供「下載 CSV」按鈕，會套用當下的季度與問題篩選。

**分成兩份報表**，因為一部動畫可以有多個平台連結：

| 報表 | 一列代表 | 可以填寫的欄位 |
| :--- | :--- | :--- |
| 動畫資料 `anime` | 一部動畫 | 人工繁中標題、新增別名（多個用 `\|` 分隔，只新增不刪除）、繁中簡介、確認台灣無正版（是／否）、內部備註 |
| 平台連結 `links` | 一筆平台連結 | 平台名稱、平台 ID、例外網址、已確認台灣可看（是／否，新增時留空視為待確認）、觀看模式、下架時間、下架備註、上架中（是／否）、觀看備註 |

- 下載範圍可選單一季度（人氣前 50／100／200 部）、歷年人氣（前 50／100 部）或編輯過的動畫，並可用待補問題篩選。
- 每列都附上 AniList ID、日文原名與目前標題供對照（動畫資料另附目前別名）；上傳時會核對日文原名，避免在 Excel 排序後編號和內容對不上。標題列註明「（勿改）」的欄位只用來辨識，不能修改。
- 連結報表中，還沒有平台連結的動畫也會列出一列，「連結編號」留空；填完即新增一筆。要新增第二個平台就複製該列，並清空連結編號。
- 上傳時依**欄位名稱**讀取，欄位順序可以調換；缺少必要欄位或出現不認識的欄位就拒絕。

**填寫規則**：
- **空白代表不修改**，避免漏填就把原資料清掉；真的要清空時填 `[清空]`。
- **CSV 不能刪除資料**，刪掉一列也不會影響網站；要下架請把「上架中」改成「否」。
- 下架時間接受 `2026-12-31 23:59` 與 Excel 常自動改成的 `2026/12/31 23:59`，一律視為台灣時間，存檔時轉成 `2026-12-31T23:59:00+08:00`。
- 平台 ID、網址等檢查與後台表單**共用同一套規則**；例外網址只接受 `http://` 或 `https://` 開頭。

**上傳流程**：
1. **檢查**：先選擇報表類型再上傳，逐列檢查，錯誤訊息標明第幾列、哪一欄、什麼問題，例如「第 12 列，平台 ID：只能輸入英文、數字、- 和 _」。
2. **預覽**：顯示新增、修改與未變更的筆數，並列出每筆「原本 → 改成」。此時不寫入資料庫（程式會在 transaction 裡試做一次再全部復原，讓預覽與套用的檢查結果一致）。
3. **確認套用**：後端必須重新檢查檔案，不可信任前端傳回的預覽結果；套用前先備份資料庫到 `backend/backups/`；備份不會自動刪除，太多時由站長自行清理。
4. **全部成功或全部不改**：整批包在一個 transaction，只要一列有錯就全部不寫入。成功後，更新的連結標記為 `source = 'manual'`。

**防止舊報表蓋掉新資料**：匯出時附上「版本（勿改）」（`row_version`）。若下載後該筆已在後台改過，版本就會不同，預覽時標示「資料已更新，請重新下載」並拒絕套用。

**Excel 與安全注意事項**：
- **編碼**：匯出使用 UTF-8（含 BOM），Excel 才不會顯示亂碼。上傳只接受 UTF-8；Excel 若存成一般「CSV（逗號分隔）」會變成 Big5，簡體字等會永久變成 `?`，所以要拒絕並提示「請另存為『CSV UTF-8（逗號分隔）』」。
- **長數字**：Excel 可能把長數字 ID 改成 `1.23E+11`，偵測到這種格式就報錯，不可自行猜測還原。
- **公式攻擊**：以 `=`、`+`、`-`、`@` 開頭的內容，匯出時用 `csv-stringify` 的 `escape_formulas: true` 在前面加上 `'`，避免 Excel 當成公式執行；匯入時只移除這種保護用的 `'`。
- **限制**：只接受 `.csv`，最大 2 MB、2,000 列；需要站長 Token，寫入一律使用參數化查詢。

### 4.4 RWD 響應式設計（前台與後台都要支援）
**原則**：先做手機版，再用 Bootstrap 的 `sm`／`md`／`lg`／`xl` 往上調整，不另外做一套手機網站。

| 項目 | 手機（小於 768px） | 平板（768–991px） | 電腦（992px 以上） |
| :--- | :--- | :--- | :--- |
| 動畫卡片 | 一列 2 張 | 一列 3–4 張 | 一列 5–6 張 |
| 前台導覽列 | 漢堡選單，搜尋框放在選單內 | 漢堡選單 | 完整顯示 |
| 動畫詳情頁 | 封面在上、資訊在下 | 左右兩欄 | 左右兩欄 |
| 篩選器 | 每個欄位占滿寬度 | 排成一列 | 排成一列 |
| 後台選單 | 收進側邊滑出選單（Bootstrap Offcanvas） | 同手機 | 固定在左側 |
| 後台表格 | 改成一筆一張卡片，按鈕放在卡片底部 | 表格，必要時在表格內左右捲動 | 完整表格 |
| 回報表單 | 全螢幕 Modal | 一般 Modal | 一般 Modal |

- 整個頁面不可出現左右捲軸；長標題要換行或以「…」省略，不可撐破版面。
- 按鈕與可點區域至少 44×44px；輸入框文字至少 16px，避免 iPhone 點擊時自動放大畫面。
- 重要資訊不可只靠滑鼠移過才顯示，因為手機沒有這個動作。
- 封面圖設定固定比例與 `loading="lazy"`，避免載入時版面跳動，也節省手機流量。
- CSV 頁在手機上可以下載與上傳，但畫面提示「建議使用電腦填寫」。
- **驗收**：每個頁面都要在 375px、768px、1280px 三種寬度檢查。

### 4.5 視覺設計規則
**核心想法**：前台像電影院，背景近乎全黑，讓海報當主角；重點色由**季節**決定，換季時會自動改變。共用樣式都在 `frontend/src/main.css`。

| 前台底色 | 色碼 | 變數 |
| :--- | :--- | :--- |
| 頁面背景 | `#0d0b10` | `--site-bg` |
| 面板與滿版色塊 | `#1a1620` | `--site-surface` |
| 一般文字 | `#f5f1ea` | `--site-text` |
| 次要文字 | `#a59dad` | `--bs-secondary-color` |

| 季節 | 亮色 `--season-color`（按鈕、重點） | 暗色 `--season-deep`（首頁大字、大面積） |
| :--- | :--- | :--- |
| 冬 `WINTER` | 冰藍 `#a9d8f5` | `#3a7ba3` |
| 春 `SPRING` | 櫻粉 `#ffb0c8` | `#b34d70` |
| 夏 `SUMMER` | 水綠 `#5fd6c4` | `#1f8375` |
| 秋 `FALL` | 柿橘 `#ffa64d` | `#b3611a` |
| 沒有季度 `NONE` | 淡紫 `#d8c9f7` | `#7561a8` |

- **前後台分開**：前台外框是 `.site`，並加上 `data-bs-theme="dark"`；後台沒有 `.site`，所以維持淺色。兩邊共用的元件要用 `--site-text`、`--site-surface` 等變數，不要直接寫白色或黑色。
- **用法**：在元素加上 `data-season="FALL"`，裡面就能用 `var(--season-color)` 與 `var(--season-deep)` 取得顏色，不要直接寫死色碼。前台與後台外框預設為本季，歷年總覽用選擇的季度，詳情頁用作品播出的季度。
- **亮色上面固定放深色文字**（`--site-ink`），不可放白字，否則看不清楚；暗色上面才放白字，而且只用在大型文字。
- **狀態色**：不跟著季節改變，前台在 `.site` 覆蓋 Bootstrap 的變數：紅 `#c93842`、黃 `#f2cc5c`、藍 `#6fa8d6`、灰 `#5c5169`（已到期）。後台使用 Bootstrap 預設色。
- **不使用 Sass**：季節色要在瀏覽器執行時切換，只有 CSS 變數做得到，所以覆蓋 Bootstrap 顏色一律用 CSS 變數。
- **字型分工**（都是 OFL 授權，由 `@fontsource-variable` 套件提供，只下載畫面用到的字）：
  - **宋體** `Noto Serif TC`（`--site-cover-font`）：只用在首頁的「秋番」大字。
  - **黑體** `Noto Sans TC`：標題、內文、按鈕與選單。
  - **圓體** `Chiron GoRound TC`（`--site-number-font`）：年份、名次、評分、收藏人數、播出時間與下架倒數。
- **共用 class**：`season-band`（滿版色塊）、`page-title`（頁面大標題）、`panel`（圓角面板）。
- **滾動視差**：只用在首頁主視覺。使用 `useParallax.js`，速度寫在元件的 CSS；訪客在系統設定「減少動態效果」時不啟用。
- **只有首頁的主視覺做得很搶眼**，其他地方保持簡單；動畫海報不加卡片外框。
- 後台以好讀好按為主，不使用深色配色：淺色背景、白色面板與表格，不使用大面積的季節色。

---

## 5. URL 拼接規則、API 來源實話說明與台灣平台清單

### 5.1 導流 URL 與 ID 的取得策略
- **Bangumi API v0 實際能給什麼**：主要提供中文標題（`name_cn`）、中文簡介（`summary`）、評分、每週播映表與部分 `infobox`，**並沒有標準化的台灣串流平台 ID 欄位**。
- **務實取得順序**：
  1. **`bangumi-data` 批次匯入（主要來源）**：Phase 2 用 `npm run import:data` 匯入，以其中的 AniList ID 對應動畫，標記 `source = 'bangumi-data'`。
  2. **後台人工補齊與更正**：人工確認的資料（`source = 'manual'`）優先權最高，不會被重新匯入覆蓋。
  3. **AniList `externalLinks` 只當後台參考**：它沒有標明台灣能不能看，也沒看到動畫瘋；其中的「Bilibili TV」與本站收錄的港澳台版不同。因此**不會自動顯示在前台**，要站長確認後才存成 `manual`。
- **實測涵蓋率（2026-12-27，2026 秋番人氣前 50 部）**：36 部對應得到 `bangumi-data`，31 部有繁中標題，22 部有動畫瘋資料。其餘要靠後台補，程式會自動列入 4.3.1 節的待補清單，前台顯示「平台資料整理中」。
- **匯入規則（`importBangumiData.js`）**：
  - 只收白名單：`gamer`、`bilibili_hk_mo_tw`、`bilibili_tw`、`muse_tw`、`ani_one`、`ani_one_asia`、`netflix`、`disneyplus`、`crunchyroll`。港澳專用的 `gamer_hk`、`bilibili_hk_mo`、`muse_hk` 不匯入。
  - 來源代碼本身就代表台灣可看的（動畫瘋、bilibili、木棉花 TW、Ani-One），`is_tw_confirmed` 存 1。
  - `netflix`、`disneyplus`、`crunchyroll` 沒有地區資訊，`is_tw_confirmed` 存 0，只在後台等待確認，不可直接當成台灣可看。Crunchyroll 預設停用。
  - 同一部動畫在同一平台已有 `manual` 連結時就跳過；重複執行不能產生重複資料。
  - 自動匯入的連結若有錯，請在後台修正或設為下架，不要刪除，否則下次匯入會再出現。
  - 來源資料若自帶完整網址（`url` 欄位，例如部分木棉花作品），存進 `custom_url`。
  - 來源沒有提供觀看模式，`access_type` 留空，前台不顯示，**不可預設成「訂閱」**。
  - 沒有 AniList ID 的作品先略過。
  - 來源有少數作品共用同一個 AniList ID（實測 8,430 筆對應到 8,341 部）：以開播日 `begin` 最早的一筆當主資料，其餘中文標題存進 `anime_aliases`，平台連結照常合併，避免標題被後面的資料蓋掉。

### 5.2 URL 自動拼接邏輯（`backend/utils/urlBuilder.js` 與 `frontend/src/utils/urlHelper.js`）
統一使用 3 層優先順序：
1. **有填寫 `custom_url`** → 直接回傳 `custom_url`。
2. **有 `external_id` 且平台有 `watch_url_template`** → 將 `{id}` 替換為 `encodeURIComponent(external_id)`。
3. **兩者都沒有** → 退回 `search_url_template`，將 `{keyword}` 替換為 `encodeURIComponent(動畫標題)`。

### 5.3 預設平台清單、URL 拼接範本與下架公告查看提示（`seedPlatforms.js`）

| 平台名稱 | 觀看網址拼接範本 `watch_url_template` | 下架公告通常在哪裡看（`notice_note` 範例） |
| :--- | :--- | :--- |
| **巴哈姆特動畫瘋** | `https://acg.gamer.com.tw/acgDetail.php?s={id}` | 動畫瘋官方 FB 粉專／站內公告／巴哈社群到期整理文 |
| **bilibili（嗶哩嗶哩）** | `https://www.bilibili.com/bangumi/media/md{id}/` | 番劇頁提示（**僅收錄標註「僅限港澳台」正版授權番劇**） |
| **木棉花 Muse TW（YT）** | `https://www.youtube.com/playlist?list={id}` | 木棉花官方 FB／YouTube 頻道社群貼文 |
| **羚邦 Ani-One 中文（YT）** | `https://www.youtube.com/playlist?list={id}` | Ani-One 官方 FB／YouTube 頻道社群貼文 |
| **Netflix** | `https://www.netflix.com/title/{id}` | 無統一總清單頁；僅在作品頁與播放頂端顯示（`help.netflix.com/zh-tw/node/41298`） |
| **Disney+** | `https://www.disneyplus.com/browse/entity-{id}` | 官方社群公告與月度片單新聞 |
| **Crunchyroll** | `https://www.crunchyroll.com/series/{id}` | 官方 News／公告頁 |
| **MyVideo** | `https://www.myvideo.net.tw/details/3/{id}` | 站內最新消息／影片頁標示下架日期 |
| **friDay影音** | `https://video.friday.tw/anime/detail/{id}` | 站內公告／官方 FB 粉專 |
| **Hami Video** | `https://hamivideo.hinet.net/product/{id}.do` | 站內公告／影片頁到期標示 |
| **LINE TV** | `https://www.linetv.tw/drama/{id}` | 站內公告／官方粉專 |
| **CATCHPLAY+** | `https://www.catchplay.com/tw/video/{id}` | 站內片單／即將下架專區 |
| **愛奇藝 iQIYI 國際版** | `https://www.iq.com/album/{id}` | 站內公告／官方社群 |
| **LiTV** | `https://www.litv.tv/anime/watch/{id}` | 站內公告／官方粉專 |

> **動畫瘋 ID 注意**：這裡用的是巴哈「作品頁」編號（`acgDetail.php?s=120396` 的 `120396`），頁面內有各集的動畫瘋連結。它和單集網址 `animeVideo.php?sn=` 的編號**不同，不能混填**；若只有單集網址，請填在 `custom_url`。

---

## 6. SQLite 資料庫結構（共 7 張表，已做正規化）

### 6.1 設計原則（給新手看）
正規化就是「**同一件事只存在一個地方，一格只放一個值**」，改資料時才不會改了一處、漏了另一處。

| 原則 | 本專案的做法 |
| :--- | :--- |
| 一格只放一個值 | 別名拆成 `anime_aliases`，一列一個。禁止把多個值用逗號塞進同一欄 |
| 同一資料不重複存 | 日文名、英文名、封面只存在 `anime`；人工修改只存在 `anime_overrides` |
| 用外鍵確保對得上 | 連結、別名、覆蓋、回報都必須對應到 `anime` 裡存在的動畫；有平台編號時也必須存在於 `platforms` |
| 能算出來的不存 | 剩餘天數、完整觀看網址、是否待補，都在查詢時計算 |

**表格關係**：
```text
anime（動畫主表）─┬─ 1 對 0或1 ─ anime_overrides（人工覆蓋）
                  ├─ 1 對多 ─── anime_aliases（別名）
                  ├─ 1 對多 ─── anime_streaming_links（平台連結）─ 多對 1 ─ platforms（平台）
                  └─ 1 對多 ─── anime_reports（訪客回報）─ 多對 0或1 ─ platforms（平台）
api_cache（獨立的暫存表）
```

### 6.2 建表語法
在 `backend/db/database.js` 連線後先執行 `PRAGMA foreign_keys = ON`（每次連線都要設定），再自動建立以下 7 張表：

```sql
-- 1. 正版平台字典、URL 拼接規則與下架公告來源表
CREATE TABLE IF NOT EXISTS platforms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,           -- 平台名稱，例如「巴哈姆特動畫瘋」
  short_code TEXT NOT NULL UNIQUE,     -- 簡稱代碼，例如「bahamut」「bilibili」，匯入程式用它找平台
  color TEXT NOT NULL DEFAULT 'primary', -- Bootstrap 按鈕顏色（primary/danger/info/dark）
  watch_url_template TEXT,             -- URL 拼接範本，例如 https://acg.gamer.com.tw/acgDetail.php?s={id}
  id_hint TEXT,                        -- 後台填寫提示，告訴站長 ID 要從網址哪裡找
  search_url_template TEXT,            -- 找不到連結時的搜尋網址，例如 https://...kw={keyword}
  notice_url TEXT,                     -- 該平台發布下架公告的頁面／粉專網址（後台一鍵點開）
  notice_note TEXT,                    -- 備註去哪裡看下架消息（例：每月月底 FB 公布）
  sort_order INTEGER NOT NULL DEFAULT 0, -- 排序權重（數字越小越前面）
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)) -- 1=啟用, 0=停用
);

-- 2. 動畫主表（只放外部來源的基本資料，可隨時重新匯入）
CREATE TABLE IF NOT EXISTS anime (
  anilist_id INTEGER PRIMARY KEY,      -- AniList 的唯一 ID，其他表都用它對應動畫
  bangumi_id INTEGER,                  -- Bangumi ID（來自 bangumi-data）
  title_native TEXT,                   -- 日文原名
  title_english TEXT,                  -- 英文名稱（來自 AniList）
  title_zh_hant TEXT,                  -- 繁中標題（來自 bangumi-data，多個時取第一個，其餘存別名表）
  title_zh_hans TEXT,                  -- 簡中標題（來自 bangumi-data，供搜尋用）
  cover_image TEXT,                    -- 封面圖網址（來自 AniList）
  format TEXT,                         -- 類型（來自 AniList，例如 TV / MOVIE / OVA）
  season_year INTEGER,                 -- 播出年份（來自 AniList）
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. 動畫人工覆蓋表（只放站長親自填寫的內容，重新匯入不會動到）
CREATE TABLE IF NOT EXISTS anime_overrides (
  anilist_id INTEGER PRIMARY KEY,      -- 對應 anime.anilist_id
  bangumi_id INTEGER,                  -- 只在自動配對錯誤時填寫，空白代表沿用 anime.bangumi_id
  title_zh TEXT,                       -- 人工指定的繁中標題（優先權最高）
  synopsis_zh TEXT,                    -- 人工填寫的繁中簡介（優先權最高）
  is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0,1)), -- 1=首頁精選
  admin_note TEXT,                     -- 站長內部備註（前台不顯示）
  no_tw_platform_confirmed_at TEXT,    -- 站長確認「台灣無正版」的日期，空白=尚未確認，滿 90 天提醒複查
  row_version INTEGER NOT NULL DEFAULT 1, -- 每次修改就加 1，避免舊的 CSV 蓋掉新資料
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (anilist_id) REFERENCES anime(anilist_id)
);

-- 4. 動畫別名表（一列一個別名，供模糊搜尋）
CREATE TABLE IF NOT EXISTS anime_aliases (
  anilist_id INTEGER NOT NULL,         -- 對應 anime.anilist_id
  alias TEXT NOT NULL CHECK (length(trim(alias)) > 0), -- 例如「間諜過家家」
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','bangumi-data')), -- 重新匯入時只更新 bangumi-data 的別名
  PRIMARY KEY (anilist_id, alias),     -- 同一部動畫不會有重複別名
  FOREIGN KEY (anilist_id) REFERENCES anime(anilist_id)
);

-- 5. 動畫正版播放連結與下架倒數表
CREATE TABLE IF NOT EXISTS anime_streaming_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  anilist_id INTEGER NOT NULL,         -- 對應哪一部動畫
  platform_id INTEGER NOT NULL,        -- 對應 platforms.id
  external_id TEXT,                    -- 該動畫在此平台的 ID（用來套進 watch_url_template）
  custom_url TEXT,                     -- 例外用的完整網址（有填寫時優先使用，可留空）
  is_tw_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (is_tw_confirmed IN (0,1)), -- 1=已確認台灣可看, 0=待確認（只在後台顯示）
  access_type TEXT CHECK (access_type IN ('免費','免費含廣告','會員搶先','訂閱','單集購買')), -- 空白=待確認
  note TEXT,                           -- 前台觀看備註（例：需大會員）
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','bangumi-data')), -- 站長編輯過就改為 manual
  expire_at TEXT CHECK (expire_at GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]+08:00'), -- 預計下架時間，固定台灣時區，如 2026-12-31T23:59:00+08:00，無期限留空
  expire_note TEXT,                    -- 下架提醒備註（例：授權到期，預計不續約）
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0,1)), -- 1=上架中, 0=已下架（保留紀錄不刪除）
  verified_at TEXT,                    -- 站長最後確認日期（例：2026-12-27）
  row_version INTEGER NOT NULL DEFAULT 1, -- 每次修改就加 1，避免舊的 CSV 蓋掉新資料
  FOREIGN KEY (anilist_id) REFERENCES anime(anilist_id),
  FOREIGN KEY (platform_id) REFERENCES platforms(id)
);

-- 防止重複連結：有 ID 比 ID，沒有 ID 就比網址（一般 UNIQUE 遇到空值會失效，所以用 COALESCE）
CREATE UNIQUE INDEX IF NOT EXISTS idx_links_unique
  ON anime_streaming_links (anilist_id, platform_id, COALESCE(external_id, custom_url, ''));
-- 加快下架倒數專區依日期排序
CREATE INDEX IF NOT EXISTS idx_links_expire ON anime_streaming_links (expire_at);

-- 6. 訪客資料錯誤回報表（不存姓名、Email 或 IP）
CREATE TABLE IF NOT EXISTS anime_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  anilist_id INTEGER NOT NULL,         -- 回報哪一部動畫
  platform_id INTEGER,                 -- 回報哪個平台（只有 info 類型留空）
  report_type TEXT NOT NULL CHECK (report_type IN ('link_broken','removed','wrong_id','missing_platform','tw_unavailable','info')),
  suggested_external_id TEXT,          -- 訪客建議的正確 ID（只有 wrong_id 使用）
  info_field TEXT CHECK (info_field IN ('title','synopsis','cover','air_date')), -- 哪一項有誤（只有 info 使用）
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')), -- 未處理／已處理／不需處理
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, -- 回報時間（UTC，顯示時轉台灣時間）
  resolved_at TEXT,                    -- 處理時間（UTC）
  FOREIGN KEY (anilist_id) REFERENCES anime(anilist_id),
  FOREIGN KEY (platform_id) REFERENCES platforms(id),
  -- 以下確保「問題類型」與「填寫的欄位」互相符合
  CHECK ((report_type = 'info') = (platform_id IS NULL)),
  CHECK ((report_type = 'info') = (info_field IS NOT NULL)),
  CHECK ((report_type = 'wrong_id') = (suggested_external_id IS NOT NULL)),
  CHECK (suggested_external_id IS NULL OR (length(suggested_external_id) BETWEEN 1 AND 64
    AND suggested_external_id NOT GLOB '*[^A-Za-z0-9_-]*'))
);
CREATE INDEX IF NOT EXISTS idx_reports_group ON anime_reports (status, anilist_id, platform_id, report_type);

-- 7. 外部 API 快取表（重啟伺服器後仍有效，減少 AniList 429）
CREATE TABLE IF NOT EXISTS api_cache (
  cache_key TEXT PRIMARY KEY,          -- 由查詢名稱與參數組成的識別字串
  response_json TEXT NOT NULL,         -- API 回傳內容
  expires_at INTEGER NOT NULL          -- 到期時間（毫秒時間戳），過期就重新抓取
);
```

### 6.3 寫入規則
- **先有動畫，才能有其他資料**：`anime` 的資料列來自 `bangumi-data` 匯入，或後端從 AniList 取得動畫（列表、搜尋、詳情）時自動寫入。
- **各來源只更新自己的欄位**：用 `INSERT ... ON CONFLICT(anilist_id) DO UPDATE`，AniList 更新英文名、封面、類型與年份；`bangumi-data` 更新中文標題與 Bangumi ID；日文原名以 AniList 為主，空白時才用 `bangumi-data` 補。
- **匯入連結用 `ON CONFLICT DO NOTHING`**，不要用 `INSERT OR IGNORE`，因為後者會連同不合格的資料一起默默略過，出錯時很難發現。
- **匯入時整批包在一個 transaction**，中途失敗就全部復原，不留下半套資料。
- **修改時版本加 1**：不論從後台表單或 CSV 修改，`anime_overrides` 與 `anime_streaming_links` 都要同時執行 `row_version = row_version + 1`。尚無人工資料的動畫，CSV 版本填 `0`；只新增別名時，也要更新或建立該動畫的 `anime_overrides` 列。
- **不刪除平台與動畫**：平台改用 `is_active = 0` 停用，避免既有連結找不到平台。

### 6.4 刻意保留的例外
- `api_cache.response_json` 整包存 JSON：它只是可隨時清空的暫存，不是正式資料。
- `anime` 與 `anime_overrides` 都有 `bangumi_id`：一個是自動配對，一個是人工更正，意義不同；讀取時以人工更正優先。

---

## 7. 後端 API 端點一覽

| 後端 API 端點（對前端開放） | 用途 | 認證 |
| :--- | :--- | :--- |
| `GET /api/anime/season?year=&season=&sort=&page=` | 抓取當季或歷年季番（代理 AniList＋合併平台資料） | 公開 |
| `GET /api/anime/ranking?type=&page=` | 取得人氣／評分排行榜（排序與分數都只用 AniList） | 公開 |
| `GET /api/anime/search?q=` | 關鍵字搜尋動畫（中文先查本地標題，再查 AniList） | 公開 |
| `GET /api/anime/schedule` | 取得本週每天播出的集數（節目表） | 公開 |
| `GET /api/anime/expiring?platformId=` | 取得**下架倒數專區**清單（依 `expire_at` 排序） | 公開 |
| `GET /api/anime/:anilistId` | 動畫詳情（整合 AniList＋Bangumi＋SQLite＋自動拼接 `watch_url`） | 公開 |
| `POST /api/anime/:anilistId/reports` | 訪客送出資料錯誤回報（有次數限制） | 公開 |
| `GET /api/platforms` | 取得啟用中的正版平台清單與規則 | 公開 |
| `GET /api/anime/featured` | 取得站長精選（顯示在首頁） | 公開 |
| `POST /api/admin/login` | 站長密碼登入，回傳 Token | 公開 |
| `GET /api/admin/overview` | 後台總覽的統計數字 | 需 Token |
| `GET /api/admin/anime/suggest?q=` | **模糊關鍵字自動提醒**（整合 SQLite 標題/別名＋繁簡轉換＋Bangumi/AniList） | 需 Token |
| `GET /api/admin/todo?scope=&year=&season=&page=` | **待補清單**：自動篩出缺資料的動畫與完成進度（`scope` 為 `season` 或 `popular`；問題篩選在前端處理） | 需 Token |
| `PUT /api/admin/anime/:anilistId/streaming-status` | 標記或取消「台灣無正版」 | 需 Token |
| `GET /api/admin/reports?status=` | 取得訪客回報（相同問題合併並計次） | 需 Token |
| `PUT /api/admin/reports/status` | 將一組回報（傳入多個 ID）標為已處理或不需處理 | 需 Token |
| `GET /api/admin/anime-records` | 取得所有已人工編輯過的動畫列表 | 需 Token |
| `GET /api/admin/anime/:anilistId` | 取得一部動畫的後台編輯資料 | 需 Token |
| `GET /api/admin/expiring` | 取得後台下架管理清單（含各平台 `notice_url` 與已設定到期日的連結） | 需 Token |
| `PUT /api/admin/anime/:anilistId` | 新增或更新某部動畫的人工覆蓋資料（含 `aliases`） | 需 Token |
| `POST /api/admin/anime/:anilistId/links` | 新增一筆平台動畫 ID／例外網址／下架日期 | 需 Token |
| `PUT /api/admin/links/:linkId` | 修改既有連結（ID、台灣可看、上架狀態、`expire_at`、`expire_note`） | 需 Token |
| `DELETE /api/admin/links/:linkId` | 刪除一筆平台連結 | 需 Token |
| `GET/POST /api/admin/platforms`、`PUT /api/admin/platforms/:id` | 查詢、新增或修改平台字典、URL 拼接範本與下架公告來源連結 | 需 Token |
| `GET /api/admin/csv/:type` | 下載 CSV 報表（`type` 為 `anime` 或 `links`，可帶入待補清單的篩選條件；`page` 是起始頁、`pages` 是頁數，每頁 50 部） | 需 Token |
| `POST /api/admin/csv/:type/preview` | 上傳 CSV，回傳逐列錯誤與差異預覽，不寫入資料 | 需 Token |
| `POST /api/admin/csv/:type/import` | 重新檢查並批次套用 CSV，任何一列有錯就全部不寫入 | 需 Token |
| `GET /api/admin/export` | 匯出所有人工資料與平台規則為 JSON 檔（備份用） | 需 Token |

---

## 8. 新手友善的程式碼註解規範

Claude Code 在撰寫每個前後端檔案時，請遵守以下標準：
1. **檔案頂部說明**：用 2–4 行註解說明這個檔案負責什麼、會被誰呼叫。
2. **函式說明**：寫清楚目的、傳入參數與回傳結果。
3. **複雜邏輯白話解釋**：例如 GraphQL 查詢、SQL `LIKE` 模糊查詢、`opencc-js` 簡繁轉換、中文輸入法 `compositionend` 防抖、URL 拼接與反解析邏輯、剩餘天數計算，都要用台灣日常開發用語解釋「為什麼這樣寫」。
4. **變數命名清楚**：用 `searchKeyword`、`suggestionList`、`isComposing`、`aliases`、`expireAt` 等一眼看懂的名字，避免過度縮寫。

---

## 9. 分階段開發路線圖（直接貼給 Claude Code 的指令）

> **目前進度（2026-12-27）**：第一版（Phase 1 至 Phase 5）已完成。啟動教學請看 `README.md`。
>
> **第一版完成後的調整**：歷年總覽與排行榜改成無限捲動；待補清單改成分頁；移除港澳地區設定，前台只顯示已確認台灣可看的平台；首頁改成雜誌風主視覺與橫向排行，並新增每日節目表；前台改成影院黑配色，並分工使用三種字體。
>
> **常用指令**：`npm run dev` 啟動網站、`npm run import:data` 更新中文標題與平台 ID、`npm run seed:demo` 寫入測試下架資料、`npm run seed:demo:clear` 清除測試資料、`npm run lint` 檢查程式、`npm run lint:fix` 自動修正。

建議一次只讓 Claude Code 執行一個階段，確認能正常運作後再往下走：

### Phase 1：建立前後端骨架、檔案路由與 SQLite 資料庫
> 「請閱讀 `CLAUDE.md`，執行 Phase 1：建立根目錄 `.gitignore`、`.env.example` 與使用 `concurrently` 的 `package.json`（一個 `npm run dev` 同時啟動前後端）；建立 `backend/`（Express + SQLite `better-sqlite3` 自動建表，依第 6 節建立 7 張表、索引與外鍵＋使用 `INSERT OR IGNORE` 的 `seedPlatforms.js`＋`urlBuilder.js`）；建立 `frontend/`（Vite + Vue 3 + JavaScript + Bootstrap 5 + Vue Router 5 內建檔案路由 `vue-router/vite`，設定 `dts: false` 並把 `VueRouter()` 放在 `vue()` 之前，建立 `src/pages/` 空白頁面與 `vite.config.js` 的 `/api` proxy）。請遵守繁體中文註解規範。」

### Phase 2：完成資料匯入與後端 API 代理（bangumi-data + AniList + Bangumi + URL 拼接）
> 「請依照 `CLAUDE.md` 執行 Phase 2：先實作 `importBangumiData.js`（依 5.1 節白名單與匯入規則，可重複執行）與 `seedDemo.js`（標明【測試】的下架資料，可一鍵清除），再實作 `anilistProxy.js`（所有公開查詢加上 `isAdult: false` 過濾成人向作品，並使用 `api_cache` 快取）、`bangumiProxy.js`（帶自訂 `User-Agent` 並使用 `opencc-js` 做繁簡轉換）、`urlBuilder.js`（拼接＋反解析 ID）與 `animeRoutes.js`（含 `/api/anime/expiring`，以及依 4.1.2 節驗證並限制次數的回報 API）。」

### Phase 3：完成前台情報網站與下架倒數專區
> 「請依照 `CLAUDE.md` 執行 Phase 3：完成前台 `pages/index.vue`、`pages/archive.vue`、`pages/ranking.vue`、`pages/expiring.vue`、`pages/anime/[id].vue`、`pages/watchlist.vue`、`pages/[...path].vue` 與共用元件（`ExpiringBadge.vue`、`PlatformButtons.vue`、`ReportModal.vue`），全部頁面依 4.4 節支援 RWD，評分與排行的顯示依 4.1.1 節。」

### Phase 4：完成後台登入、模糊關鍵字自動提醒與下架發布介面
> 「請依照 `CLAUDE.md` 執行 Phase 4：實作 `backend/middleware/auth.js`、`adminRoutes.js`（含 `GET /api/admin/anime/suggest?q=` 多來源模糊關鍵字查詢＋繁簡相容），以及前端 `AnimeAutocomplete.vue`（含防抖 300ms、中文輸入法 `compositionend` 保護，並顯示 `format` 格式徽章如 `TV` / `MOVIE` / `OVA` 與年份避免選錯季）、`pages/admin-login.vue`、`pages/admin.vue`、`pages/admin/index.vue`、`pages/admin/todo.vue`（待補清單，規則依 4.3.1 節）、`pages/admin/reports.vue`（訪客回報，依 4.3.2 節）、`pages/admin/platforms.vue`、`pages/admin/anime.vue`（含 `aliases` 別名欄位與網址即時預覽）、`pages/admin/expiring.vue`（各平台公告來源快速連結＋發布倒數＋一鍵下架／續約），並在 `router/index.js` 加入後台登入守衛；所有後台頁面依 4.4 節支援 RWD。」

### Phase 4B：完成 CSV 批次修改
> 「請依照 `CLAUDE.md` 執行 Phase 4B：依 4.3.3 節實作 `csvService.js`、CSV 的下載／預覽／套用 API 與 `pages/admin/csv.vue`，並在待補清單加入『下載 CSV』按鈕。請測試中文、內容含逗號與換行、Big5 檔案、科學記號 ID、過期版本，以及其中一列有錯時整批不寫入。」

### Phase 5：備份匯出與細節完善
> 「請依照 `CLAUDE.md` 執行 Phase 5：補上後台『匯出 JSON 備份』功能、前台封面破圖 `@error` 佔位圖、頁尾 API 來源（含 `bangumi-data` 的 CC BY 4.0 標示）與正版導流免責聲明、清除【測試】下架資料，檢查所有頁面在 375px、768px、1280px 的 RWD 顯示，並檢查所有外連按鈕皆有 `target="_blank" rel="noopener noreferrer"`，最後在 `README.md` 寫下新手啟動教學。」

---

## 10. 新手常見地雷與除錯清單

1. **中文輸入法組字會觸發多餘搜尋**：在 `AnimeAutocomplete.vue` 實作搜尋時，務必搭配 `compositionstart` / `compositionend` 與 300ms debounce，避免打「間諜」注音途中就發出好幾次無意義請求。
2. **系列作季數與劇場版混淆**：AniList / Bangumi 每一季與劇場版都是獨立 ID；下拉選單請同時顯示 `format`（`TV` / `MOVIE` / `OVA`）與播出年份，並留意多部動畫有時會合法共用同一個平台頁面 ID。
3. **`vue-router/vite` 插件順序與 `dts` 設定**：`VueRouter({ dts: false })` 在 `vite.config.js` 必須寫在 `vue()` 之前，避免路由失效或產生 TypeScript 宣告檔。
4. **忘記過濾 R18 與重複塞資料**：AniList 查詢記得帶 `isAdult: false`；`seedPlatforms.js` 記得用 `INSERT OR IGNORE`。
5. **不要把 Bangumi API 當成完整台灣平台 ID 庫**：Bangumi API v0 主要用來補繁中標題、簡介與評分；平台 ID 先由 `bangumi-data` 匯入，缺漏處再由後台人工填寫。
6. **URL 拼接與時區處理**：範本固定使用 `{id}` 與 `{keyword}` 並加上 `encodeURIComponent()`；計算 `expire_at` 剩餘天數時請留意台灣時間（`UTC+8`）。
7. **後端密碼、`.gitignore` 與 API 429 防護**：把 `ADMIN_PASSWORD`、`JWT_SECRET`、`BANGUMI_USER_AGENT` 放在 `.env` 並確保 `.gitignore` 有排除 `.env` 與 `*.db`；確認 `anilistProxy.js` 有使用 `api_cache`，避免觸發 HTTP `429`（2026-12-27 實測上限為每分鐘 30 次）。
8. **bilibili 連結地區限制**：收錄 bilibili 連結時，請務必確認是「**僅限港澳台**」等正版授權頁面，並在 `note` 欄註明是否需要大會員。
9. **上線前確認 API 使用條款**：若要放廣告或營利，請先閱讀 AniList 的使用條款，確認商用與資料儲存規定（目前**尚未確認**）。
10. **不要混用兩站評分**：排行照 AniList 排、卡片卻顯示 Bangumi 分數，會讓訪客以為排行壞掉；一律依 4.1.1 節處理。
11. **回報次數限制要抓對 IP**：部署到反向代理（如 Nginx）後面時，要正確設定 Express 的 `trust proxy`，否則所有訪客會被當成同一個 IP 而一起被擋；但也不可無條件信任所有代理，否則限制會被繞過。
12. **只做前端檢查等於沒檢查**：任何人都能跳過網頁直接呼叫 API，所以停用按鈕只是提升使用體驗，後端一定要重新驗證並使用參數化查詢。
13. **不要用逗號把多個值塞進同一欄**：例如別名存成 `甲,乙` 會很難查詢、也容易拼錯。畫面上可以用逗號輸入，但存進資料庫前要拆開。
14. **Excel 會偷改 CSV**：長數字變科學記號、日期格式改變、簡體字變成 `?` 都很常見，所以上傳後一定要先檢查與預覽，不可直接寫入。
15. **安裝時不要開啟編譯腳本**：`better-sqlite3` 已附上編譯好的檔案，但依照 `package-lock.json` 安裝時，npm 仍可能嘗試重新編譯，沒有 Python 與 C++ 工具的電腦就會失敗，所以 `.npmrc` 設定了 `ignore-scripts=true`。
