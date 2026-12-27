// 從開源的 bangumi-data 匯入中文標題與正版平台 ID。
// 使用方式：在專案根目錄執行 npm run import:data，可以重複執行來更新資料。
// 站長手動修改的資料存在別的地方或標記為 manual，不會被這裡蓋掉。

import { pathToFileURL } from 'node:url'
import { db } from '../db/database.js'
import { seedPlatforms } from '../db/seedPlatforms.js'
import { isValidExternalId } from '../utils/validators.js'

const DATA_URL = 'https://unpkg.com/bangumi-data@0.3/dist/data.json'

// 白名單：只有列在這裡的來源才會匯入。
// bangumi-data 也收錄 BT 與盜版站，絕對不可以改成「全部匯入」。
// regions 空白代表來源沒有說明地區，前台會顯示「地區待確認」。
const allowedSites = {
  gamer: { platform: 'bahamut', regions: ['TW'] },
  gamer_hk: { platform: 'bahamut', regions: ['HK', 'MO'] },
  bilibili_hk_mo_tw: { platform: 'bilibili', regions: ['TW', 'HK', 'MO'] },
  bilibili_tw: { platform: 'bilibili', regions: ['TW'] },
  bilibili_hk_mo: { platform: 'bilibili', regions: ['HK', 'MO'] },
  muse_tw: { platform: 'muse_tw', regions: ['TW'] },
  muse_hk: { platform: 'muse_hk', regions: ['HK', 'MO'] },
  ani_one: { platform: 'ani_one', regions: ['TW', 'HK', 'MO'] },
  ani_one_asia: { platform: 'ani_one', regions: ['TW', 'HK', 'MO'] },
  netflix: { platform: 'netflix', regions: [] },
  disneyplus: { platform: 'disneyplus', regions: [] },
  crunchyroll: { platform: 'crunchyroll', regions: [] },
}

/** 從 sites 清單找出某個網站的數字 ID，例如 AniList ID；找不到就回傳 null。 */
function findNumericId(sites, siteName) {
  const id = sites.find((site) => site.site === siteName)?.id
  return /^\d{1,9}$/.test(id ?? '') ? Number(id) : null
}

/**
 * 整理一部動畫的平台連結，同平台且同 ID 的資料會合併地區。
 * 例如 gamer（台灣）與 gamer_hk（港澳）的 ID 相同時，會變成一筆三地都能看的連結。
 */
function collectLinks(sites) {
  const links = new Map()

  for (const site of sites) {
    // Object.hasOwn 確認名稱真的列在白名單裡。
    if (!Object.hasOwn(allowedSites, site.site) || !isValidExternalId(site.id)) {
      continue
    }

    const { platform, regions } = allowedSites[site.site]
    const key = `${platform}|${site.id}`
    const link = links.get(key) ?? {
      platform,
      externalId: site.id,
      // 只接受 https 開頭的完整網址。
      customUrl: site.url?.startsWith('https://') ? site.url : null,
      regions: new Set(),
    }

    regions.forEach((region) => link.regions.add(region))
    links.set(key, link)
  }

  return [...links.values()]
}

/**
 * 把 bangumi-data 的內容寫入資料庫。
 * @param {import('better-sqlite3').Database} database 資料庫連線
 * @param {object[]} items bangumi-data 的動畫清單
 * @returns {{ animeCount: number, addedLinkCount: number }} 處理的動畫數與新增的連結數
 */
export function importItems(database, items) {
  const platformIds = new Map(
    database
      .prepare('SELECT short_code, id FROM platforms')
      .all()
      .map((platform) => [platform.short_code, platform.id]),
  )

  // ON CONFLICT 代表動畫已存在時改成更新。
  // excluded 是「這次準備寫入的新資料」；COALESCE 會取第一個不是空白的值，
  // 所以日文原名以資料庫已有的 AniList 資料為主。
  const saveAnime = database.prepare(`
    INSERT INTO anime (anilist_id, bangumi_id, title_native, title_zh_hant, title_zh_hans)
    VALUES (@anilistId, @bangumiId, @titleNative, @titleZhHant, @titleZhHans)
    ON CONFLICT (anilist_id) DO UPDATE SET
      bangumi_id = excluded.bangumi_id,
      title_native = COALESCE(anime.title_native, excluded.title_native),
      title_zh_hant = excluded.title_zh_hant,
      title_zh_hans = excluded.title_zh_hans,
      updated_at = CURRENT_TIMESTAMP
  `)
  const saveAlias = database.prepare(`
    INSERT INTO anime_aliases (anilist_id, alias, source)
    VALUES (?, ?, 'bangumi-data')
    ON CONFLICT DO NOTHING
  `)
  const findManualLink = database.prepare(`
    SELECT 1 FROM anime_streaming_links
    WHERE anilist_id = ? AND platform_id = ? AND source = 'manual'
  `)
  const saveLink = database.prepare(`
    INSERT INTO anime_streaming_links (
      anilist_id, platform_id, external_id, custom_url,
      region_tw, region_hk, region_mo, source
    ) VALUES (
      @anilistId, @platformId, @externalId, @customUrl,
      @regionTw, @regionHk, @regionMo, 'bangumi-data'
    )
    ON CONFLICT DO NOTHING
  `)

  // 少數作品共用同一個 AniList ID。依開播日排序後，最早的一筆當主資料。
  const sortedItems = [...items].sort((a, b) =>
    (a.begin || '9999').localeCompare(b.begin || '9999'),
  )

  // transaction 代表整批一起成功；中途出錯會全部復原。
  const runImport = database.transaction(() => {
    const importedIds = new Set()
    let addedLinkCount = 0

    // 自動匯入的別名每次重建，來源刪掉的錯誤別名才會跟著消失。
    database.prepare("DELETE FROM anime_aliases WHERE source = 'bangumi-data'").run()

    for (const item of sortedItems) {
      const anilistId = findNumericId(item.sites, 'aniList')
      if (!anilistId) {
        continue
      }

      const traditionalTitles = item.titleTranslate?.['zh-Hant'] ?? []
      const simplifiedTitles = item.titleTranslate?.['zh-Hans'] ?? []
      let aliases = [...traditionalTitles, ...simplifiedTitles]

      if (!importedIds.has(anilistId)) {
        importedIds.add(anilistId)
        saveAnime.run({
          anilistId,
          bangumiId: findNumericId(item.sites, 'bangumi'),
          titleNative: item.title,
          titleZhHant: traditionalTitles[0] ?? null,
          titleZhHans: simplifiedTitles[0] ?? null,
        })
        // 第一個標題已經存在主表，這裡只留下其他譯名。
        aliases = [...traditionalTitles.slice(1), ...simplifiedTitles.slice(1)]
      }

      for (const alias of aliases) {
        if (alias.trim()) {
          saveAlias.run(anilistId, alias.trim())
        }
      }

      for (const link of collectLinks(item.sites)) {
        const platformId = platformIds.get(link.platform)

        // 站長已經確認過這個平台，就不再加入自動資料。
        if (findManualLink.get(anilistId, platformId)) {
          continue
        }

        const result = saveLink.run({
          anilistId,
          platformId,
          externalId: link.externalId,
          customUrl: link.customUrl,
          regionTw: link.regions.has('TW') ? 1 : 0,
          regionHk: link.regions.has('HK') ? 1 : 0,
          regionMo: link.regions.has('MO') ? 1 : 0,
        })
        addedLinkCount += result.changes
      }
    }

    return { animeCount: importedIds.size, addedLinkCount }
  })

  return runImport()
}

/** 下載最新資料並匯入。 */
async function main() {
  console.log('正在下載 bangumi-data…')
  const response = await fetch(DATA_URL, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) {
    throw new Error(`下載失敗，HTTP ${response.status}`)
  }

  const { items } = await response.json()
  // 正常約有 9,000 筆。數量太少代表下載內容異常，直接停止比較安全。
  if (!Array.isArray(items) || items.length < 5000) {
    throw new Error('下載的資料不完整，已取消匯入')
  }

  seedPlatforms(db)
  const { animeCount, addedLinkCount } = importItems(db, items)
  console.log(`匯入完成：處理 ${animeCount} 部動畫，新增 ${addedLinkCount} 筆平台連結`)
}

// 只有直接執行這個檔案時才開始下載；被測試程式匯入時不會。
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
