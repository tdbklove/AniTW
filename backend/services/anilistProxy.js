// 代替前端呼叫 AniList GraphQL API，提供季番、排行、搜尋與動畫詳情。
// 所有查詢都會排除成人作品，並使用快取，避免超過 AniList 的請求次數限制。

import { db } from '../db/database.js'
import { createHttpError } from '../utils/httpError.js'
import { getWithCache } from './apiCache.js'

const ANILIST_API_URL = 'https://graphql.anilist.co'
const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS

// 高評分榜的最低收藏人數，避免很少人看的作品衝到前面。
const MIN_POPULARITY_FOR_SCORE_RANKING = 10000

// 節目表最多抓幾頁，一頁 50 集。
const MAX_AIRING_PAGES = 8

const sortOptions = {
  popularity: ['POPULARITY_DESC', 'ID'],
  score: ['SCORE_DESC', 'ID'],
  trending: ['TRENDING_DESC', 'ID'],
}

// GraphQL 可以指定只要哪些欄位。fragment 是「可重複使用的欄位清單」。
const cardFields = `
  fragment CardFields on Media {
    id
    title { native romaji english }
    coverImage { extraLarge large }
    bannerImage
    format
    status
    episodes
    season
    seasonYear
    averageScore
    popularity
    genres
  }
`

// 收到「請求太多次」後，在這個時間以前都不再呼叫 AniList。
let blockedUntil = 0

/**
 * 送出 GraphQL 查詢。
 * @param {string} query GraphQL 查詢內容
 * @param {object} variables 查詢變數；與查詢分開傳送，避免使用者輸入被當成語法
 * @returns {Promise<object>} AniList 回傳的 data
 */
async function callAnilist(query, variables) {
  if (Date.now() < blockedUntil) {
    throw createHttpError(503, '動畫資料來源忙碌中，請一分鐘後再試')
  }

  let response
  try {
    response = await fetch(ANILIST_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
      // 10 秒沒有回應就放棄，避免訪客一直等待。
      signal: AbortSignal.timeout(10_000),
    })
  } catch (error) {
    console.error('無法連線到 AniList', error)
    throw createHttpError(503, '暫時無法取得動畫資料，請稍後再試')
  }

  if (response.status === 429) {
    // Retry-After 是 AniList 要求等待的秒數，沒有提供時等 60 秒。
    const waitSeconds = Number(response.headers.get('Retry-After')) || 60
    blockedUntil = Date.now() + waitSeconds * 1000
    throw createHttpError(503, '動畫資料來源忙碌中，請一分鐘後再試')
  }

  if (response.status === 404) {
    throw createHttpError(404, '找不到這部動畫')
  }

  const result = await response.json().catch(() => null)
  // GraphQL 就算查詢失敗，也可能回傳 HTTP 200，所以還要檢查 errors。
  if (!response.ok || !result?.data || result.errors) {
    console.error('AniList 查詢失敗', response.status, result?.errors)
    throw createHttpError(503, '暫時無法取得動畫資料，請稍後再試')
  }

  return result.data
}

// AniList 只更新自己負責的欄位，不會動到中文標題與人工資料。
// COALESCE 用來避免 AniList 暫時沒有資料時，把原有內容清成空白。
const saveAnime = db.prepare(`
  INSERT INTO anime (
    anilist_id, title_native, title_english, cover_image, format, season_year
  ) VALUES (
    @anilistId, @titleNative, @titleEnglish, @coverImage, @format, @seasonYear
  )
  ON CONFLICT (anilist_id) DO UPDATE SET
    title_native = COALESCE(excluded.title_native, anime.title_native),
    title_english = COALESCE(excluded.title_english, anime.title_english),
    cover_image = COALESCE(excluded.cover_image, anime.cover_image),
    format = COALESCE(excluded.format, anime.format),
    season_year = COALESCE(excluded.season_year, anime.season_year),
    updated_at = CURRENT_TIMESTAMP
`)

/** 把從 AniList 取得的動畫存進主表，之後才能新增連結、別名與回報。 */
const saveAnimeList = db.transaction((mediaList) => {
  for (const media of mediaList) {
    saveAnime.run({
      anilistId: media.id,
      titleNative: media.title.native ?? media.title.romaji,
      titleEnglish: media.title.english,
      coverImage: media.coverImage.extraLarge ?? media.coverImage.large,
      format: media.format,
      seasonYear: media.seasonYear,
    })
  }
})

/** 取得一頁清單並存檔，季番與排行共用。 */
async function fetchPage(query, variables) {
  const { Page } = await callAnilist(query, variables)
  saveAnimeList(Page.media)
  return { media: Page.media, hasNextPage: Page.pageInfo.hasNextPage }
}

/**
 * 取得某一季的動畫。
 * @param {object} options
 * @param {number} options.year 年份
 * @param {string} options.season WINTER / SPRING / SUMMER / FALL
 * @param {string} options.sort popularity / score / trending
 * @param {number} options.page 第幾頁
 * @param {number} [options.perPage] 一頁幾部，最多 50
 * @returns {Promise<{ media: object[], hasNextPage: boolean }>}
 */
export function getSeasonAnime({ year, season, sort, page, perPage = 24 }) {
  const query = `
    query ($year: Int, $season: MediaSeason, $sort: [MediaSort], $page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(
          type: ANIME, isAdult: false,
          seasonYear: $year, season: $season, sort: $sort
        ) { ...CardFields }
      }
    }
    ${cardFields}
  `
  return getWithCache(
    `anilist:season:v2:${year}:${season}:${sort}:${perPage}:${page}`,
    HOUR_MS,
    () => fetchPage(query, { year, season, sort: sortOptions[sort], page, perPage }),
  )
}

/**
 * 取得排行榜，排序與顯示的數字都只使用 AniList。
 * @param {object} options
 * @param {string} options.type popularity（歷年人氣）或 score（歷年高評分）
 * @param {number} options.page 第幾頁
 * @param {number} [options.perPage] 一頁幾部，最多 50
 * @returns {Promise<{ media: object[], hasNextPage: boolean }>}
 */
export function getAllTimeRanking({ type, page, perPage = 24 }) {
  const query = `
    query ($sort: [MediaSort], $minPopularity: Int, $page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(
          type: ANIME, isAdult: false,
          sort: $sort, popularity_greater: $minPopularity
        ) { ...CardFields }
      }
    }
    ${cardFields}
  `
  return getWithCache(`anilist:ranking:${type}:${perPage}:${page}`, 6 * HOUR_MS, () =>
    fetchPage(query, {
      sort: sortOptions[type],
      minPopularity: type === 'score' ? MIN_POPULARITY_FOR_SCORE_RANKING : 0,
      page,
      perPage,
    }),
  )
}

/**
 * 搜尋動畫：一次取得「本地中文標題找到的動畫」與「AniList 自己找到的動畫」。
 * @param {string} keyword 搜尋關鍵字
 * @param {number[]} localIds 本地資料庫找到的 AniList ID，最多 50 個
 * @returns {Promise<object[]>} 不重複的動畫，本地找到的排在前面
 */
export function searchAnime(keyword, localIds) {
  // @include(if: ...) 代表條件成立才執行這一段查詢。
  const query = `
    query ($keyword: String, $localIds: [Int], $hasLocalIds: Boolean!) {
      localResults: Page(perPage: 50) @include(if: $hasLocalIds) {
        media(type: ANIME, isAdult: false, id_in: $localIds, sort: POPULARITY_DESC) {
          ...CardFields
        }
      }
      anilistResults: Page(perPage: 20) {
        media(type: ANIME, isAdult: false, search: $keyword, sort: SEARCH_MATCH) {
          ...CardFields
        }
      }
    }
    ${cardFields}
  `
  const cacheKey = `anilist:search:${JSON.stringify([keyword.toLowerCase(), localIds])}`

  return getWithCache(cacheKey, 30 * MINUTE_MS, async () => {
    const data = await callAnilist(query, {
      keyword,
      localIds,
      hasLocalIds: localIds.length > 0,
    })
    const allResults = [...(data.localResults?.media ?? []), ...data.anilistResults.media]

    // Map 以 ID 為鍵，相同動畫只會保留一筆。
    const uniqueResults = new Map()
    for (const media of allResults) {
      if (!uniqueResults.has(media.id)) {
        uniqueResults.set(media.id, media)
      }
    }

    const mediaList = [...uniqueResults.values()]
    saveAnimeList(mediaList)
    return mediaList
  })
}

/**
 * 依 ID 取得多部動畫，例如補齊下架清單缺少的封面。
 * @param {number[]} anilistIds 最多 50 個 AniList ID
 * @returns {Promise<object[]>}
 */
export function getAnimeByIds(anilistIds) {
  const query = `
    query ($ids: [Int]) {
      Page(perPage: 50) {
        pageInfo { hasNextPage }
        media(type: ANIME, isAdult: false, id_in: $ids) { ...CardFields }
      }
    }
    ${cardFields}
  `
  const sortedIds = [...anilistIds].sort((a, b) => a - b)
  return getWithCache(`anilist:ids:${sortedIds.join(',')}`, 24 * HOUR_MS, async () => {
    const { media } = await fetchPage(query, { ids: sortedIds })
    return media
  })
}

/**
 * 取得一段時間內播出的每一集，給每日節目表使用。
 * @param {number} startAt 開始時間（秒）
 * @param {number} endAt 結束時間（秒），不包含這個時間點
 * @returns {Promise<{ episode: number, airingAt: number, media: object }[]>} 依播出時間排序
 */
export function getAiringEpisodes(startAt, endAt) {
  const query = `
    query ($after: Int, $before: Int, $page: Int) {
      Page(page: $page, perPage: 50) {
        pageInfo { hasNextPage }
        airingSchedules(airingAt_greater: $after, airingAt_lesser: $before, sort: TIME) {
          episode
          airingAt
          media { ...CardFields isAdult countryOfOrigin }
        }
      }
    }
    ${cardFields}
  `
  return getWithCache(`anilist:airing:${startAt}:${endAt}`, HOUR_MS, async () => {
    const episodes = []

    // 一頁最多 50 集，一週通常要抓 3 到 4 頁；設定上限避免意外抓個不停。
    for (let page = 1; page <= MAX_AIRING_PAGES; page += 1) {
      // AniList 的 greater 不包含等於，所以往前 1 秒，才不會漏掉整點播出的集數。
      const variables = { after: startAt - 1, before: endAt, page }
      const { Page } = await callAnilist(query, variables)
      episodes.push(...Page.airingSchedules)
      if (!Page.pageInfo.hasNextPage) {
        break
      }
    }

    // 播出時間的查詢無法直接加上 isAdult: false，所以取得後再排除成人作品，
    // 同時只留下日本動畫。
    const japaneseEpisodes = episodes.filter(
      ({ media }) => !media.isAdult && media.countryOfOrigin === 'JP',
    )
    saveAnimeList(japaneseEpisodes.map((item) => item.media))
    return japaneseEpisodes
  })
}

/**
 * 取得單一動畫的完整資料。
 * @param {number} anilistId AniList ID
 * @returns {Promise<object>} 找不到或屬於成人作品時會丟出 404 錯誤
 */
export function getAnimeDetail(anilistId) {
  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME, isAdult: false) {
        ...CardFields
        description(asHtml: false)
        duration
        source
        siteUrl
        startDate { year month day }
        endDate { year month day }
        nextAiringEpisode { episode airingAt }
        studios(isMain: true) { nodes { name } }
        externalLinks { site url type language }
      }
    }
    ${cardFields}
  `
  return getWithCache(`anilist:detail:v2:${anilistId}`, 6 * HOUR_MS, async () => {
    const { Media } = await callAnilist(query, { id: anilistId })
    saveAnimeList([Media])
    return Media
  })
}
