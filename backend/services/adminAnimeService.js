// 後台的動畫資料：關鍵字建議、讀取與儲存人工修改的內容。由 adminRoutes.js 使用。

import { db } from '../db/database.js'
import { createHttpError } from '../utils/httpError.js'
import { toTaiwanTimeText } from '../utils/timeHelper.js'
import { parseBoolean, parseText } from '../utils/validators.js'
import { chooseTitle, findLocalAnimeIds, getLocalAnime } from './animeData.js'
import { getAnimeByIds, getAnimeDetail, searchAnime } from './anilistProxy.js'
import { searchBangumiIds } from './bangumiProxy.js'
import { getAdminLinks } from './linkService.js'

const MAX_SUGGESTIONS = 15

// 每個欄位的檢查規則，後台表單與 CSV 批次修改共用。
export const animeFieldParsers = {
  titleZh: (value) => parseText(value, { label: '繁中標題', max: 200 }),
  synopsisZh: (value) => parseText(value, { label: '繁中簡介', max: 5000 }),
  adminNote: (value) => parseText(value, { label: '內部備註', max: 1000 }),
}

const findOverride = db.prepare('SELECT * FROM anime_overrides WHERE anilist_id = ?')
const findAliases = db.prepare(
  'SELECT alias, source FROM anime_aliases WHERE anilist_id = ? ORDER BY rowid',
)
const findIdByBangumiId = db.prepare('SELECT anilist_id FROM anime WHERE bangumi_id = ?')
const findMaintained = db.prepare(`
  SELECT 1 FROM anime_overrides WHERE anilist_id = @id
  UNION
  SELECT 1 FROM anime_streaming_links WHERE anilist_id = @id AND source = 'manual'
`)
const findRecords = db.prepare(`
  SELECT anilist_id FROM anime_overrides
  UNION
  SELECT anilist_id FROM anime_streaming_links WHERE source = 'manual'
  ORDER BY anilist_id DESC
`)
const saveOverride = db.prepare(`
  INSERT INTO anime_overrides (
    anilist_id, bangumi_id, title_zh, synopsis_zh, is_featured, admin_note
  ) VALUES (@anilistId, @bangumiId, @titleZh, @synopsisZh, @isFeatured, @adminNote)
  ON CONFLICT (anilist_id) DO UPDATE SET
    bangumi_id = excluded.bangumi_id,
    title_zh = excluded.title_zh,
    synopsis_zh = excluded.synopsis_zh,
    is_featured = excluded.is_featured,
    admin_note = excluded.admin_note,
    row_version = anime_overrides.row_version + 1,
    updated_at = CURRENT_TIMESTAMP
`)
const saveNoPlatformDate = db.prepare(`
  INSERT INTO anime_overrides (anilist_id, no_tw_platform_confirmed_at)
  VALUES (@anilistId, @confirmedAt)
  ON CONFLICT (anilist_id) DO UPDATE SET
    no_tw_platform_confirmed_at = excluded.no_tw_platform_confirmed_at,
    row_version = anime_overrides.row_version + 1,
    updated_at = CURRENT_TIMESTAMP
`)
const deleteManualAliases = db.prepare(
  "DELETE FROM anime_aliases WHERE anilist_id = ? AND source = 'manual'",
)
const insertAlias = db.prepare(`
  INSERT INTO anime_aliases (anilist_id, alias, source) VALUES (?, ?, 'manual')
  ON CONFLICT DO NOTHING
`)

/** 整理成下拉選單與列表共用的格式。 */
function formatSummary(anilistId) {
  const anime = getLocalAnime(anilistId)
  return {
    anilistId,
    title: chooseTitle(anime),
    titleNative: anime.title_native,
    titleEnglish: anime.title_english,
    aliases: findAliases.all(anilistId).map((row) => row.alias),
    coverImage: anime.cover_image,
    format: anime.format,
    seasonYear: anime.season_year,
    isMaintained: Boolean(findMaintained.get({ id: anilistId })),
  }
}

/** 取得站長編輯過的動畫。 */
export function getMaintainedAnime() {
  return findRecords.all().map((row) => formatSummary(row.anilist_id))
}

/**
 * 依關鍵字建議動畫，例如輸入「間諜」會列出所有相關作品。
 * 先查本地資料庫，不夠時才查 Bangumi 與 AniList，避免浪費請求次數。
 * @param {unknown} value 使用者輸入的關鍵字
 * @returns {Promise<object[]>} 最多 15 部，已維護的排在前面
 */
export async function suggestAnime(value) {
  const keyword = parseText(value, { label: '關鍵字', max: 50 }) ?? ''
  if (keyword.length < 2) {
    throw createHttpError(400, '請輸入至少 2 個字')
  }

  const foundIds = new Set(findLocalAnimeIds(keyword))

  // 直接輸入 AniList ID 也可以。86 這類數字可能同時是標題，所以標題結果仍會保留。
  const numericId = /^\d{1,9}$/.test(keyword) ? Number(keyword) : null

  // 本地找不到中文名稱時，用 Bangumi 的中文搜尋補查。
  const hasChineseCharacter = /\p{Script=Han}/u.test(keyword)
  if (hasChineseCharacter && foundIds.size === 0) {
    for (const bangumiId of await searchBangumiIds(keyword)) {
      const row = findIdByBangumiId.get(bangumiId)
      if (row) {
        foundIds.add(row.anilist_id)
      }
    }
  }

  // 匯入的動畫一開始沒有封面與類型，要從 AniList 補齊才能分辨是哪一季。
  const isLocalDataComplete =
    foundIds.size > 0 &&
    [...foundIds].slice(0, MAX_SUGGESTIONS).every((id) => getLocalAnime(id).cover_image)

  let orderedIds = [...foundIds]
  if (!hasChineseCharacter || !isLocalDataComplete) {
    try {
      const mediaList = await searchAnime(keyword, orderedIds)
      const idMatches = numericId ? await getAnimeByIds([numericId]) : []
      // 用 Set 合併並去除重複，AniList 的結果依人氣排序，所以放在前面。
      orderedIds = [
        ...new Set([...idMatches, ...mediaList].map((media) => media.id).concat(orderedIds)),
      ]
    } catch (error) {
      // AniList 暫時不能用時，仍然顯示本地找到的動畫。
      console.warn(`關鍵字建議無法使用 AniList：${error.message}`)
      if (numericId && getLocalAnime(numericId)) {
        orderedIds = [...new Set([numericId, ...orderedIds])]
      }
    }
  }

  // sort 不會打亂同分項目的順序，所以只會把「已維護」的動畫移到前面。
  return orderedIds
    .filter((id) => getLocalAnime(id))
    .map(formatSummary)
    .sort((a, b) => Number(b.isMaintained) - Number(a.isMaintained))
    .slice(0, MAX_SUGGESTIONS)
}

/**
 * 取得編輯一部動畫需要的所有資料。
 * @param {number} anilistId AniList ID
 */
export async function getAdminAnime(anilistId) {
  let media = null
  try {
    // 會順便把動畫存進資料庫，所以貼上全新的 AniList ID 也能編輯。
    media = await getAnimeDetail(anilistId)
  } catch (error) {
    // 本地已有這部動畫時，就算 AniList 故障也能繼續編輯。
    if (!getLocalAnime(anilistId)) {
      throw error
    }
  }

  const anime = getLocalAnime(anilistId)
  const override = findOverride.get(anilistId)
  const aliases = findAliases.all(anilistId)

  return {
    ...formatSummary(anilistId),
    // 沒有人工標題時會使用的標題，讓站長知道留空的結果。
    automaticTitle: chooseTitle({ ...anime, title_zh: null }),
    automaticBangumiId: anime.bangumi_id,
    titleZh: override?.title_zh ?? '',
    synopsisZh: override?.synopsis_zh ?? '',
    bangumiId: override?.bangumi_id ?? null,
    isFeatured: override?.is_featured === 1,
    adminNote: override?.admin_note ?? '',
    noTwPlatformConfirmedAt: override?.no_tw_platform_confirmed_at ?? null,
    manualAliases: aliases.filter((row) => row.source === 'manual').map((row) => row.alias),
    importedAliases: aliases.filter((row) => row.source !== 'manual').map((row) => row.alias),
    links: getAdminLinks(anilistId),
    // AniList 的外部連結沒有標明台港澳能不能看，只給站長參考。
    externalLinks: (media?.externalLinks ?? [])
      .filter((link) => link.type === 'STREAMING' && link.url)
      .map((link) => ({ site: link.site, url: link.url, language: link.language })),
  }
}

/** 取得 CSV 需要的人工資料；沒有編輯過的動畫，版本是 0。 */
export function getCsvAnime(anilistId) {
  const override = findOverride.get(anilistId)
  return {
    titleZh: override?.title_zh ?? null,
    synopsisZh: override?.synopsis_zh ?? null,
    adminNote: override?.admin_note ?? null,
    noTwPlatform: Boolean(override?.no_tw_platform_confirmed_at),
    aliases: findAliases.all(anilistId).map((row) => row.alias),
    rowVersion: override?.row_version ?? 0,
  }
}

/**
 * 套用 CSV 的一列修改，沒有列出的欄位維持原本內容。內容必須先由 csvService 檢查過。
 * @param {number} anilistId AniList ID
 * @param {object} changes 只包含有改變的欄位；newAliases 是要新增的別名清單
 */
export function updateAnimeFromCsv(anilistId, changes) {
  const { newAliases = [], noTwPlatform, ...fields } = changes
  const override = findOverride.get(anilistId)

  db.transaction(() => {
    // 就算只新增別名也會執行，這樣版本才會加 1，舊的 CSV 就不能再套用。
    saveOverride.run({
      anilistId,
      bangumiId: override?.bangumi_id ?? null,
      titleZh: override?.title_zh ?? null,
      synopsisZh: override?.synopsis_zh ?? null,
      isFeatured: override?.is_featured ?? 0,
      adminNote: override?.admin_note ?? null,
      ...fields,
    })
    newAliases.forEach((alias) => insertAlias.run(anilistId, alias))
    if (noTwPlatform !== undefined) {
      saveStreamingStatus(anilistId, { noTwPlatform })
    }
  })()
}

/** 把「甲,乙，丙」拆成不重複的別名清單。 */
function parseAliases(value) {
  const text = parseText(value, { label: '別名', max: 2000 }) ?? ''
  const aliases = text
    .split(/[,，\n]/)
    .map((alias) => alias.trim())
    .filter(Boolean)

  if (aliases.some((alias) => alias.length > 200)) {
    throw createHttpError(400, '每個別名最多 200 個字')
  }
  return [...new Set(aliases)]
}

/** 儲存人工標題、別名、簡介等資料。空白代表使用自動資料。 */
export function saveAnimeOverride(anilistId, body) {
  if (!getLocalAnime(anilistId)) {
    throw createHttpError(404, '找不到這部動畫')
  }

  const bangumiId = body.bangumiId ?? null
  if (bangumiId !== null && !(Number.isInteger(bangumiId) && bangumiId > 0 && bangumiId < 1e9)) {
    throw createHttpError(400, 'Bangumi ID 必須是正整數')
  }

  const values = {
    anilistId,
    bangumiId,
    titleZh: animeFieldParsers.titleZh(body.titleZh),
    synopsisZh: animeFieldParsers.synopsisZh(body.synopsisZh),
    isFeatured: Number(parseBoolean(body.isFeatured, '首頁精選')),
    adminNote: animeFieldParsers.adminNote(body.adminNote),
  }
  const aliases = parseAliases(body.aliases)

  // 標題與別名要一起成功，所以放在同一個 transaction。
  db.transaction(() => {
    saveOverride.run(values)
    deleteManualAliases.run(anilistId)
    aliases.forEach((alias) => insertAlias.run(anilistId, alias))
  })()
}

/** 標記或取消「確認台灣無正版」。 */
export function saveStreamingStatus(anilistId, body) {
  if (!getLocalAnime(anilistId)) {
    throw createHttpError(404, '找不到這部動畫')
  }
  const isConfirmed = parseBoolean(body.noTwPlatform, '確認台灣無正版')
  const confirmedAt = isConfirmed ? toTaiwanTimeText(new Date()).slice(0, 10) : null
  saveNoPlatformDate.run({ anilistId, confirmedAt })
  return { noTwPlatformConfirmedAt: confirmedAt }
}
