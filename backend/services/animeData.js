// 整合 AniList 資料與本地資料庫，產生前端要的動畫格式。
// animeRoutes.js 會使用這裡的函式，資料庫查詢也集中在這個檔案。

import { db } from '../db/database.js'
import { getKeywordVariants, toTraditional } from '../utils/chineseConverter.js'
import { toTaiwanTimeText } from '../utils/timeHelper.js'
import { buildWatchUrl } from '../utils/urlBuilder.js'

const DAY_MS = 24 * 60 * 60 * 1000

// LEFT JOIN 代表「就算沒有人工覆蓋資料，也要列出這部動畫」。
const findAnime = db.prepare(`
  SELECT
    anime.*,
    overrides.title_zh,
    overrides.synopsis_zh,
    overrides.no_tw_platform_confirmed_at,
    COALESCE(overrides.bangumi_id, anime.bangumi_id) AS effective_bangumi_id
  FROM anime
  LEFT JOIN anime_overrides AS overrides USING (anilist_id)
  WHERE anime.anilist_id = ?
`)

const linkColumns = `
  links.*,
  platforms.name AS platform_name,
  platforms.short_code,
  platforms.color,
  platforms.watch_url_template,
  platforms.search_url_template
`

const findAvailableLinks = db.prepare(`
  SELECT ${linkColumns}
  FROM anime_streaming_links AS links
  JOIN platforms ON platforms.id = links.platform_id
  WHERE links.anilist_id = @anilistId
    AND links.is_available = 1
    AND platforms.is_active = 1
    AND (links.expire_at IS NULL OR links.expire_at > @now)
  ORDER BY platforms.sort_order, links.id
`)

// 參數是 NULL 時代表不篩選，例如 @platformId IS NULL 會讓所有平台都符合。
const findExpiringLinks = db.prepare(`
  SELECT ${linkColumns}
  FROM anime_streaming_links AS links
  JOIN platforms ON platforms.id = links.platform_id
  WHERE links.is_available = 1
    AND platforms.is_active = 1
    AND links.expire_at > @oldestExpireAt
    AND (@platformId IS NULL OR links.platform_id = @platformId)
    AND (
      @region IS NULL
      OR (@region = 'TW' AND links.region_tw = 1)
      OR (@region = 'HK' AND links.region_hk = 1)
      OR (@region = 'MO' AND links.region_mo = 1)
    )
  ORDER BY links.expire_at, links.id
`)

const findActivePlatforms = db.prepare(`
  SELECT id, name, short_code, color
  FROM platforms
  WHERE is_active = 1
  ORDER BY sort_order, id
`)

// 在標題與別名中尋找部分文字。UNION 會自動去除重複的動畫。
const searchLocalIds = db.prepare(`
  SELECT anilist_id FROM anime
  WHERE title_native LIKE @pattern ESCAPE '\\'
    OR title_english LIKE @pattern ESCAPE '\\'
    OR title_zh_hant LIKE @pattern ESCAPE '\\'
    OR title_zh_hans LIKE @pattern ESCAPE '\\'
  UNION
  SELECT anilist_id FROM anime_overrides WHERE title_zh LIKE @pattern ESCAPE '\\'
  UNION
  SELECT anilist_id FROM anime_aliases WHERE alias LIKE @pattern ESCAPE '\\'
  ORDER BY anilist_id DESC
  LIMIT 50
`)

const findFeaturedIds = db
  .prepare(
    'SELECT anilist_id FROM anime_overrides WHERE is_featured = 1 ORDER BY updated_at DESC LIMIT 12',
  )
  .pluck()

/** 取得站長設為首頁精選的動畫 ID，最多 12 部。 */
export function getFeaturedIds() {
  return findFeaturedIds.all()
}

/** 從本地資料庫取得一部動畫（含人工覆蓋），不存在時回傳 undefined。 */
export function getLocalAnime(anilistId) {
  return findAnime.get(anilistId)
}

/** 依照優先順序決定要顯示的標題。 */
export function chooseTitle(localAnime, extraChineseTitle = null) {
  return (
    localAnime?.title_zh ||
    localAnime?.title_zh_hant ||
    extraChineseTitle ||
    toTraditional(localAnime?.title_zh_hans) ||
    localAnime?.title_native ||
    '標題未定'
  )
}

/** 把資料庫的三個地區欄位，轉成前端比較好用的陣列，例如 ['TW', 'HK']。 */
export function getRegions(link) {
  const regions = []
  if (link.region_tw) regions.push('TW')
  if (link.region_hk) regions.push('HK')
  if (link.region_mo) regions.push('MO')
  return regions
}

/** 把資料庫的平台連結轉成前端格式。 */
function formatLink(link, animeTitle) {
  return {
    id: link.id,
    platformId: link.platform_id,
    platformName: link.platform_name,
    platformCode: link.short_code,
    color: link.color,
    url: buildWatchUrl({
      customUrl: link.custom_url,
      externalId: link.external_id,
      animeTitle,
      watchUrlTemplate: link.watch_url_template,
      searchUrlTemplate: link.search_url_template,
    }),
    // 沒有 ID 也沒有指定網址時，連結只會到平台的搜尋頁，前端要用不同文字說明。
    isSearchLink: !link.custom_url && !link.external_id,
    // 空陣列代表地區待確認。
    regions: getRegions(link),
    accessType: link.access_type,
    note: link.note,
    expireAt: link.expire_at,
    expireNote: link.expire_note,
  }
}

/** 取得一部動畫目前可用的平台連結。 */
export function getAvailableLinks(anilistId, animeTitle) {
  return findAvailableLinks
    .all({ anilistId, now: toTaiwanTimeText(new Date()) })
    .map((link) => formatLink(link, animeTitle))
}

/**
 * 判斷台灣的平台狀態，前端依此顯示不同文字。
 * @returns {string} available / region_unconfirmed / none_confirmed / unknown
 */
export function getStreamingStatus(localAnime, links) {
  if (links.some((link) => link.regions.includes('TW'))) {
    return 'available'
  }
  if (links.some((link) => link.regions.length === 0)) {
    return 'region_unconfirmed'
  }
  return localAnime?.no_tw_platform_confirmed_at ? 'none_confirmed' : 'unknown'
}

/**
 * 把 AniList 的動畫加上中文標題與平台，變成卡片資料。
 * @param {object} media AniList 的動畫資料
 * @returns {object} 前端卡片使用的資料
 */
export function formatAnimeCard(media) {
  const localAnime = getLocalAnime(media.id)
  const title = chooseTitle(localAnime)
  const links = getAvailableLinks(media.id, title)

  return {
    anilistId: media.id,
    title,
    titleNative: media.title.native ?? media.title.romaji,
    coverImage: media.coverImage.extraLarge ?? media.coverImage.large,
    format: media.format,
    status: media.status,
    episodes: media.episodes,
    season: media.season,
    seasonYear: media.seasonYear,
    genres: media.genres,
    // 列表只使用 AniList 評分；null 代表尚無評分。
    averageScore: media.averageScore,
    popularity: media.popularity,
    streamingStatus: getStreamingStatus(localAnime, links),
    links,
  }
}

/**
 * 用關鍵字搜尋本地標題與別名，繁體與簡體都能找到。
 * @param {string} keyword 使用者輸入的關鍵字
 * @returns {number[]} 最多 50 個 AniList ID
 */
export function findLocalAnimeIds(keyword) {
  const foundIds = new Set()

  for (const variant of getKeywordVariants(keyword)) {
    // % 和 _ 在 LIKE 裡代表「任意文字」，加上反斜線才會當成普通符號。
    const escapedKeyword = variant.replace(/[\\%_]/g, '\\$&')
    for (const row of searchLocalIds.all({ pattern: `%${escapedKeyword}%` })) {
      foundIds.add(row.anilist_id)
    }
  }

  return [...foundIds].slice(0, 50)
}

/**
 * 取得下架倒數清單，依到期時間由近到遠排序。剛過期一天內的也會列出。
 * @param {object} filters
 * @param {number|null} filters.platformId 只看某個平台
 * @param {string|null} filters.region 只看某個地區
 * @returns {object[]}
 */
export function getExpiringList({ platformId, region }) {
  const oldestExpireAt = toTaiwanTimeText(new Date(Date.now() - DAY_MS))

  return findExpiringLinks.all({ platformId, region, oldestExpireAt }).map((link) => {
    const localAnime = getLocalAnime(link.anilist_id)
    const title = chooseTitle(localAnime)

    return {
      anilistId: link.anilist_id,
      title,
      titleNative: localAnime.title_native,
      coverImage: localAnime.cover_image,
      format: localAnime.format,
      seasonYear: localAnime.season_year,
      link: formatLink(link, title),
    }
  })
}

/** 取得啟用中的平台，供前端篩選與回報表單使用。 */
export function getActivePlatforms() {
  return findActivePlatforms.all().map((platform) => ({
    id: platform.id,
    name: platform.name,
    code: platform.short_code,
    color: platform.color,
  }))
}
