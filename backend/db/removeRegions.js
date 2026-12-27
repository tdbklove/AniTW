// 把舊資料庫的「台灣、香港、澳門」三個地區欄位，轉換成「是否已確認台灣可看」。
// 由 database.js 在開啟資料庫時呼叫；已經轉換過或全新的資料庫會直接略過。

import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { toTaiwanTimeText } from '../utils/timeHelper.js'

const backupFolder = fileURLToPath(new URL('../backups/', import.meta.url))

/** 檢查是不是還有舊的地區欄位。 */
function hasRegionColumns(connection) {
  return connection
    .pragma('table_info(anime_streaming_links)')
    .some((column) => column.name === 'region_tw')
}

/**
 * 轉換舊資料庫。轉換前會先備份，中途失敗則全部復原。
 * @param {import('better-sqlite3').Database} connection 資料庫連線
 * @param {string} createTablesSql 最新的建表語法
 */
export function removeRegions(connection, createTablesSql) {
  if (!hasRegionColumns(connection)) {
    return
  }

  mkdirSync(backupFolder, { recursive: true })
  // Windows 檔名不能有冒號，所以改成 -。
  const time = toTaiwanTimeText(new Date()).slice(0, 19).replaceAll(':', '-')
  const backupPath = `${backupFolder}anitw-${time}-地區轉換前.db`
  // VACUUM INTO 會把整個資料庫複製成一個新檔案。
  connection.prepare('VACUUM INTO ?').run(backupPath)

  connection.transaction(() => {
    // SQLite 不能直接修改欄位的檢查規則，所以把舊表改名、建立新表，再把資料搬過去。
    connection.exec(`
      DROP INDEX idx_links_unique;
      DROP INDEX idx_links_expire;
      DROP INDEX idx_reports_group;
      ALTER TABLE anime_streaming_links RENAME TO old_links;
      ALTER TABLE anime_reports RENAME TO old_reports;
      ALTER TABLE platforms DROP COLUMN default_region_tw;
      ALTER TABLE platforms DROP COLUMN default_region_hk;
      ALTER TABLE platforms DROP COLUMN default_region_mo;
    `)
    connection.exec(createTablesSql)

    // 自動匯入的「只有港澳可看」連結不再保留；站長親自填寫的則改成關閉，不刪除。
    connection.exec(`
      INSERT INTO anime_streaming_links (
        id, anilist_id, platform_id, external_id, custom_url, is_tw_confirmed, access_type, note,
        source, expire_at, expire_note, is_available, verified_at, row_version
      )
      SELECT
        id, anilist_id, platform_id, external_id, custom_url, region_tw, access_type, note,
        source, expire_at, expire_note,
        CASE WHEN region_tw = 0 AND region_hk + region_mo > 0 THEN 0 ELSE is_available END,
        verified_at, row_version
      FROM old_links
      WHERE NOT (region_tw = 0 AND region_hk + region_mo > 0 AND source = 'bangumi-data');

      INSERT INTO anime_reports (
        id, anilist_id, platform_id, report_type, suggested_external_id, info_field,
        status, created_at, resolved_at
      )
      SELECT
        id, anilist_id, platform_id,
        CASE report_type WHEN 'region' THEN 'tw_unavailable' ELSE report_type END,
        suggested_external_id, info_field, status, created_at, resolved_at
      FROM old_reports;

      DROP TABLE old_links;
      DROP TABLE old_reports;

      -- 木棉花 HK 只有港澳能看；Crunchyroll 不確定台灣能不能看。需要時可以在後台重新啟用。
      UPDATE platforms SET is_active = 0 WHERE short_code IN ('muse_hk', 'crunchyroll');
    `)
  })()

  console.log(`已移除地區設定，轉換前的資料庫備份在 ${backupPath}`)
}
