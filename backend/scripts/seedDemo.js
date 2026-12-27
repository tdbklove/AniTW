// 寫入幾筆標明【測試】的下架資料，方便開發時確認「下架倒數」畫面。
// 寫入：npm run seed:demo；清除：npm run seed:demo:clear
// 測試資料放在匯入程式不會使用的平台，因此不會改到真實連結。

import { db } from '../db/database.js'
import { toTaiwanTimeText } from '../utils/timeHelper.js'

const DEMO_NOTE = '【測試】非真實下架資訊'
const HOUR_MS = 60 * 60 * 1000

// hours 是距離現在幾小時後下架；負數代表已經過期。
const demoLinks = [
  { anilistId: 140960, platform: 'litv', hours: 5, regions: [1, 0, 0] },
  { anilistId: 154587, platform: 'myvideo', hours: 2 * 24, regions: [1, 0, 0] },
  { anilistId: 101922, platform: 'linetv', hours: 7 * 24, regions: [1, 1, 1] },
  { anilistId: 16498, platform: 'litv', hours: 14 * 24, regions: [0, 1, 1] },
  { anilistId: 113415, platform: 'myvideo', hours: 30 * 24, regions: [1, 0, 0] },
  { anilistId: 21459, platform: 'linetv', hours: -12, regions: [1, 0, 0] },
]

const removedCount = db
  .prepare('DELETE FROM anime_streaming_links WHERE expire_note = ?')
  .run(DEMO_NOTE).changes

if (process.argv.includes('--clear')) {
  console.log(`已清除 ${removedCount} 筆測試資料`)
} else {
  // 用 SELECT 找出平台與動畫，兩者都存在才會新增。
  const addDemoLink = db.prepare(`
    INSERT INTO anime_streaming_links (
      anilist_id, platform_id, region_tw, region_hk, region_mo, expire_at, expire_note
    )
    SELECT anime.anilist_id, platforms.id, ?, ?, ?, ?, ?
    FROM anime, platforms
    WHERE anime.anilist_id = ? AND platforms.short_code = ?
    ON CONFLICT DO NOTHING
  `)

  let addedCount = 0
  for (const link of demoLinks) {
    const expireAt = toTaiwanTimeText(new Date(Date.now() + link.hours * HOUR_MS))
    addedCount += addDemoLink.run(
      ...link.regions,
      expireAt,
      DEMO_NOTE,
      link.anilistId,
      link.platform,
    ).changes
  }

  console.log(`已寫入 ${addedCount} 筆測試資料`)
  if (addedCount < demoLinks.length) {
    console.log('部分動畫不存在，請先執行 npm run import:data')
  }
}
