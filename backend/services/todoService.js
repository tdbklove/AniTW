// 待補清單：比對 AniList 的熱門動畫與本地資料，找出需要站長處理的作品。
// 規則寫在 CLAUDE.md 4.3.1 節。由 adminRoutes.js 使用。

import { toTaiwanTimeText } from '../utils/timeHelper.js'
import { buildWatchUrl } from '../utils/urlBuilder.js'
import {
  chooseTitle,
  getAvailableLinks,
  getLocalAnime,
  getStreamingStatus,
  getUnconfirmedLinks,
} from './animeData.js'
import { getAllTimeRanking, getSeasonAnime } from './anilistProxy.js'
import { getAdminLinks } from './linkService.js'
import { getAllPlatforms } from './platformService.js'

const PAGE_SIZE = 50
export const issueCodes = [
  'missing_title',
  'missing_platform',
  'tw_unconfirmed',
  'link_expired',
  'needs_recheck',
]
// 歷年人氣只檢查前 100 部，也就是 2 頁。
export const MAX_POPULAR_PAGE = 2
const RECHECK_AFTER_DAYS = 90
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 找出一部動畫有哪些問題。
 * @param {object} anime 本地資料庫的動畫
 * @returns {string[]} 問題代碼，空陣列代表不需要處理
 */
export function findIssues(anime) {
  const issues = []
  const status = getStreamingStatus(anime, getAvailableLinks(anime.anilist_id, ''))
  const hasUnconfirmedLink = getUnconfirmedLinks(anime.anilist_id, '').length > 0
  const now = toTaiwanTimeText(new Date())

  if (!anime.title_zh && !anime.title_zh_hant) {
    issues.push('missing_title')
  }

  // 即使已經有其他平台可看，待確認的連結仍然要列出，因為前台不會顯示它們。
  if (hasUnconfirmedLink) {
    issues.push('tw_unconfirmed')
  }

  if (status === 'unknown' && !hasUnconfirmedLink) {
    issues.push('missing_platform')
  } else if (status === 'none_confirmed') {
    const confirmedTime = new Date(`${anime.no_tw_platform_confirmed_at}T00:00:00+08:00`).getTime()
    if (Date.now() - confirmedTime >= RECHECK_AFTER_DAYS * DAY_MS) {
      issues.push('needs_recheck')
    }
  }

  // 時間格式固定，所以可以直接用文字比較先後。
  const hasExpiredLink = getAdminLinks(anime.anilist_id).some(
    (link) => link.isAvailable && link.expireAt && link.expireAt <= now,
  )
  if (hasExpiredLink) {
    issues.push('link_expired')
  }

  return issues
}

/**
 * 取得一頁要檢查的動畫，參數和 getTodoList 相同。CSV 匯出也會使用。
 * @returns {Promise<{ anilistIds: number[], hasNextPage: boolean }>}
 */
export async function getAnimeInScope({ scope, year, season, page }) {
  const { media, hasNextPage } =
    scope === 'season'
      ? await getSeasonAnime({ year, season, sort: 'popularity', page, perPage: PAGE_SIZE })
      : await getAllTimeRanking({ type: 'popularity', page, perPage: PAGE_SIZE })

  return {
    anilistIds: media.map((item) => item.id),
    hasNextPage: hasNextPage && (scope === 'season' || page < MAX_POPULAR_PAGE),
  }
}

/**
 * 取得一頁待補清單。
 * @param {object} options
 * @param {string} options.scope season（單一季度）或 popular（歷年人氣）
 * @param {number} options.year 年份，只有 season 使用
 * @param {string} options.season 季度，只有 season 使用
 * @param {number} options.page 第幾頁，每頁檢查 50 部
 */
export async function getTodoList({ scope, year, season, page }) {
  const { anilistIds, hasNextPage } = await getAnimeInScope({ scope, year, season, page })

  const searchablePlatforms = getAllPlatforms().filter(
    (platform) => platform.isActive && platform.searchUrlTemplate,
  )

  const items = []
  for (const anilistId of anilistIds) {
    const anime = getLocalAnime(anilistId)
    const issues = findIssues(anime)
    if (issues.length === 0) {
      continue
    }

    const title = chooseTitle(anime)
    items.push({
      anilistId,
      title,
      titleNative: anime.title_native,
      coverImage: anime.cover_image,
      format: anime.format,
      seasonYear: anime.season_year,
      issues,
      // 等待站長確認台灣能不能看的連結。
      unconfirmedLinks: getUnconfirmedLinks(anilistId, title),
      // 各平台的站內搜尋連結，方便站長查證有沒有上架。
      searchLinks: searchablePlatforms.map((platform) => ({
        platformId: platform.id,
        name: platform.name,
        url: buildWatchUrl({
          animeTitle: title,
          searchUrlTemplate: platform.searchUrlTemplate,
        }),
      })),
    })
  }

  return {
    items,
    checkedCount: anilistIds.length,
    page,
    hasNextPage,
  }
}
