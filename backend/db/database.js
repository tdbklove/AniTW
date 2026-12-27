// 這個檔案負責開啟 SQLite 資料庫，並在第一次啟動時自動建立 7 張表。
// server.js 與之後的 routes、services 都會匯入這裡的 db 來讀寫資料。
// 資料表的設計原因寫在 CLAUDE.md 第 6 節，兩邊修改時要保持一致。

import Database from 'better-sqlite3'
import { fileURLToPath } from 'node:url'

// 用這個檔案的位置計算資料庫路徑，不論從哪個資料夾啟動都會找到同一個檔案。
const databasePath = fileURLToPath(new URL('./anitw.db', import.meta.url))

// 建表語法。IF NOT EXISTS 代表「不存在才建立」，所以重複啟動不會清掉資料。
export const createTablesSql = `
-- 1. 正版平台字典、URL 拼接規則與下架公告來源表
CREATE TABLE IF NOT EXISTS platforms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,           -- 平台名稱，例如「巴哈姆特動畫瘋」
  short_code TEXT NOT NULL UNIQUE,     -- 簡稱代碼，例如「bahamut」「bilibili」，匯入程式用它找平台
  color TEXT NOT NULL DEFAULT 'primary', -- Bootstrap 按鈕顏色（primary/danger/info/dark）
  default_region_tw INTEGER NOT NULL DEFAULT 0 CHECK (default_region_tw IN (0,1)), -- 後台新增連結時預先勾選台灣
  default_region_hk INTEGER NOT NULL DEFAULT 0 CHECK (default_region_hk IN (0,1)), -- 預先勾選香港
  default_region_mo INTEGER NOT NULL DEFAULT 0 CHECK (default_region_mo IN (0,1)), -- 預先勾選澳門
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
  region_tw INTEGER NOT NULL DEFAULT 0 CHECK (region_tw IN (0,1)), -- 1=台灣可看
  region_hk INTEGER NOT NULL DEFAULT 0 CHECK (region_hk IN (0,1)), -- 1=香港可看
  region_mo INTEGER NOT NULL DEFAULT 0 CHECK (region_mo IN (0,1)), -- 1=澳門可看；三欄都是 0 代表地區待確認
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
  report_type TEXT NOT NULL CHECK (report_type IN ('link_broken','removed','wrong_id','missing_platform','region','info')),
  suggested_external_id TEXT,          -- 訪客建議的正確 ID（只有 wrong_id 使用）
  suggested_region_tw INTEGER CHECK (suggested_region_tw IN (0,1)), -- 訪客勾選台灣（只有 region 使用）
  suggested_region_hk INTEGER CHECK (suggested_region_hk IN (0,1)), -- 訪客勾選香港（只有 region 使用）
  suggested_region_mo INTEGER CHECK (suggested_region_mo IN (0,1)), -- 訪客勾選澳門（只有 region 使用）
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
    AND suggested_external_id NOT GLOB '*[^A-Za-z0-9_-]*')),
  CHECK ((report_type = 'region') = (suggested_region_tw IS NOT NULL)),
  CHECK ((suggested_region_tw IS NULL) = (suggested_region_hk IS NULL)
    AND (suggested_region_tw IS NULL) = (suggested_region_mo IS NULL)),
  CHECK (suggested_region_tw IS NULL OR suggested_region_tw + suggested_region_hk + suggested_region_mo > 0)
);
CREATE INDEX IF NOT EXISTS idx_reports_group ON anime_reports (status, anilist_id, platform_id, report_type);

-- 7. 外部 API 快取表（重啟伺服器後仍有效，減少 AniList 429）
CREATE TABLE IF NOT EXISTS api_cache (
  cache_key TEXT PRIMARY KEY,          -- 由查詢名稱與參數組成的識別字串
  response_json TEXT NOT NULL,         -- API 回傳內容
  expires_at INTEGER NOT NULL          -- 到期時間（毫秒時間戳），過期就重新抓取
);
`

/**
 * 開啟資料庫並確認所有資料表都存在。
 * @param {string} filePath 資料庫檔案路徑；測試時可傳入 ':memory:'，只存在記憶體裡
 * @returns {Database.Database} 可用來查詢的資料庫連線
 */
export function openDatabase(filePath) {
  const connection = new Database(filePath)

  // 開啟外鍵檢查：例如不允許新增「不存在的動畫」的平台連結。
  // 這個設定不會存進檔案，所以每次連線都要執行。
  connection.pragma('foreign_keys = ON')

  // WAL 模式讓「讀取」與「寫入」比較不會互相等待。
  connection.pragma('journal_mode = WAL')

  connection.exec(createTablesSql)
  return connection
}

// 整個後端共用同一個連線。
export const db = openDatabase(databasePath)
