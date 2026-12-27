// 產生 JSON 備份：站長親自填寫的資料與平台規則。由 adminRoutes.js 使用。
// 自動匯入的資料可以用 npm run import:data 重新取得，所以不放進來。

import { db } from '../db/database.js'
import { toTaiwanTimeText } from '../utils/timeHelper.js'

/**
 * 取得所有人工資料。欄位名稱和資料庫相同，方便日後對照。
 * @returns {object} 可以直接轉成 JSON 的備份內容
 */
export function getBackupData() {
  const readAll = (sql) => db.prepare(sql).all()

  // 放在同一個 transaction，讀取途中有人修改，各張表的內容仍然一致。
  return db.transaction(() => ({
    exportedAt: toTaiwanTimeText(new Date()),
    platforms: readAll('SELECT * FROM platforms ORDER BY id'),
    // 只附上有人工資料的動畫，讓備份不用依靠其他檔案也看得懂。
    anime: readAll(`
      SELECT anilist_id, title_native, title_zh_hant FROM anime
      WHERE anilist_id IN (
        SELECT anilist_id FROM anime_overrides
        UNION
        SELECT anilist_id FROM anime_aliases WHERE source = 'manual'
        UNION
        SELECT anilist_id FROM anime_streaming_links WHERE source = 'manual'
      )
      ORDER BY anilist_id
    `),
    animeOverrides: readAll('SELECT * FROM anime_overrides ORDER BY anilist_id'),
    animeAliases: readAll(
      "SELECT * FROM anime_aliases WHERE source = 'manual' ORDER BY anilist_id, alias",
    ),
    streamingLinks: readAll(
      "SELECT * FROM anime_streaming_links WHERE source = 'manual' ORDER BY id",
    ),
  }))()
}
