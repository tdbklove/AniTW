// 前台公開 API，所有網址都以 /api 開頭，由 server.js 掛載。
// 這裡只負責檢查參數與組合結果，抓資料的細節放在 services。
// Express 5 會自動把 async 函式的錯誤交給 server.js 統一處理，不用每支都寫 try/catch。

import express from 'express'
import { reportLimiter } from '../middleware/rateLimiter.js'
import {
  chooseTitle,
  findLocalAnimeIds,
  formatAnimeCard,
  formatSchedule,
  getActivePlatforms,
  getExpiringList,
  getFeaturedIds,
  getLocalAnime,
} from '../services/animeData.js'
import {
  getAiringEpisodes,
  getAllTimeRanking,
  getAnimeByIds,
  getAnimeDetail,
  getSeasonAnime,
  searchAnime,
} from '../services/anilistProxy.js'
import { getBangumiDetail } from '../services/bangumiProxy.js'
import { saveReport } from '../services/reportService.js'
import { createHttpError } from '../utils/httpError.js'
import { htmlToText } from '../utils/textCleaner.js'
import { getCurrentSeason, getCurrentWeek } from '../utils/timeHelper.js'
import { parseChoice, parseInteger } from '../utils/validators.js'

const MAX_PAGE = 100
const MAX_ID = 999_999_999

export const animeRoutes = express.Router()

/** 把 AniList 的一頁資料轉成前端格式。 */
function formatPage({ media, hasNextPage }, page) {
  return { items: media.map(formatAnimeCard), page, hasNextPage: hasNextPage && page < MAX_PAGE }
}

/** 檢查頁碼，沒有填寫時為第 1 頁。 */
function parsePage(value) {
  return parseInteger(value, { label: '頁碼', min: 1, max: MAX_PAGE, defaultValue: 1 })
}

/** 檢查網址中的動畫 ID。 */
function parseAnilistId(value) {
  return parseInteger(value, { label: '動畫編號', min: 1, max: MAX_ID })
}

// 正版平台清單
animeRoutes.get('/platforms', (request, response) => {
  response.json({ items: getActivePlatforms() })
})

// 季番：?year=2026&season=FALL&sort=popularity&page=1，沒有填寫就使用本季
animeRoutes.get('/anime/season', async (request, response) => {
  const current = getCurrentSeason()
  const year = parseInteger(request.query.year, {
    label: '年份',
    min: 1990,
    max: current.year + 1,
    defaultValue: current.year,
  })
  const season = parseChoice(request.query.season, {
    label: '季度',
    allowed: ['WINTER', 'SPRING', 'SUMMER', 'FALL'],
    defaultValue: current.season,
  })
  const sort = parseChoice(request.query.sort, {
    label: '排序方式',
    allowed: ['popularity', 'score', 'trending'],
    defaultValue: 'popularity',
  })
  const page = parsePage(request.query.page)

  const result = await getSeasonAnime({ year, season, sort, page })
  response.json({ year, season, sort, ...formatPage(result, page) })
})

// 排行：?type=season（本季人氣）/ popularity（歷年人氣）/ score（歷年高評分）
animeRoutes.get('/anime/ranking', async (request, response) => {
  const type = parseChoice(request.query.type, {
    label: '排行類型',
    allowed: ['season', 'popularity', 'score'],
    defaultValue: 'season',
  })
  const page = parsePage(request.query.page)

  const result =
    type === 'season'
      ? await getSeasonAnime({ ...getCurrentSeason(), sort: 'popularity', page })
      : await getAllTimeRanking({ type, page })

  response.json({ type, ...formatPage(result, page) })
})

// 搜尋：?q=間諜
animeRoutes.get('/anime/search', async (request, response) => {
  const keyword = typeof request.query.q === 'string' ? request.query.q.trim() : ''
  if (keyword.length < 1 || keyword.length > 50) {
    throw createHttpError(400, '請輸入 1 到 50 個字的關鍵字')
  }

  const mediaList = await searchAnime(keyword, findLocalAnimeIds(keyword))
  response.json({ keyword, items: mediaList.map(formatAnimeCard) })
})

// 下架倒數：?platformId=1，不填代表全部平台
animeRoutes.get('/anime/expiring', async (request, response) => {
  const filters = {
    platformId:
      request.query.platformId === undefined
        ? null
        : parseInteger(request.query.platformId, { label: '平台', min: 1, max: MAX_ID }),
  }

  let items = getExpiringList(filters)

  // 匯入的動畫一開始沒有封面，這裡向 AniList 補齊並存檔，下次就不用再抓。
  const idsWithoutCover = [
    ...new Set(items.filter((item) => !item.coverImage).map((item) => item.anilistId)),
  ].slice(0, 50)

  if (idsWithoutCover.length > 0) {
    try {
      await getAnimeByIds(idsWithoutCover)
      items = getExpiringList(filters)
    } catch (error) {
      // 沒有封面仍可顯示倒數資訊，所以不讓整支 API 失敗。
      console.warn(`無法補齊下架清單封面：${error.message}`)
    }
  }

  response.json({ items })
})

// 站長在後台設定的首頁精選
animeRoutes.get('/anime/featured', async (request, response) => {
  const featuredIds = getFeaturedIds()
  const mediaList = featuredIds.length > 0 ? await getAnimeByIds(featuredIds) : []
  response.json({ items: mediaList.map(formatAnimeCard) })
})

// 每日節目表：這一週（週一到週日）每天播出的集數
animeRoutes.get('/anime/schedule', async (request, response) => {
  const week = getCurrentWeek()
  const episodes = await getAiringEpisodes(week[0].startAt, week[6].endAt)

  response.json({ days: formatSchedule(week, episodes) })
})

// 動畫詳情。:anilistId 會符合任何文字，所以必須放在上面幾個固定網址之後。
animeRoutes.get('/anime/:anilistId', async (request, response) => {
  const anilistId = parseAnilistId(request.params.anilistId)
  const media = await getAnimeDetail(anilistId)
  const localAnime = getLocalAnime(anilistId)

  const bangumi = localAnime?.effective_bangumi_id
    ? await getBangumiDetail(localAnime.effective_bangumi_id)
    : null

  const card = formatAnimeCard(media)

  response.json({
    ...card,
    title: chooseTitle(localAnime, bangumi?.title),
    titleEnglish: media.title.english,
    // 簡介優先順序：站長填寫 > Bangumi 中文 > AniList 英文
    synopsis: localAnime?.synopsis_zh || bangumi?.synopsis || htmlToText(media.description),
    duration: media.duration,
    source: media.source,
    studios: media.studios.nodes.map((studio) => studio.name),
    startDate: media.startDate,
    endDate: media.endDate,
    nextEpisode: media.nextAiringEpisode,
    // 兩站評分分開提供並標明滿分，不可以平均或合併。
    ratings: {
      anilist: { score: media.averageScore, maxScore: 100, url: media.siteUrl },
      bangumi: bangumi && {
        score: bangumi.score,
        maxScore: 10,
        ratingCount: bangumi.ratingCount,
        url: bangumi.url,
      },
    },
  })
})

// 訪客回報資料錯誤。先限制次數，再讀取內容（最多 2 KB）。
animeRoutes.post(
  '/anime/:anilistId/reports',
  reportLimiter,
  express.json({ limit: '2kb' }),
  (request, response) => {
    saveReport(parseAnilistId(request.params.anilistId), request.body)
    response.status(201).json({ message: '已收到，謝謝你的回報' })
  },
)
