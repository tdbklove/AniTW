// 後台專用 API，所有網址都以 /api/admin 開頭，由 server.js 掛載。
// 除了登入以外，每一支都必須帶著正確的 Token。
// 這裡只負責檢查參數與回傳結果，實際的讀寫放在 services。

import express from 'express'
import { db } from '../db/database.js'
import { login, requireAdmin } from '../middleware/auth.js'
import { loginLimiter } from '../middleware/rateLimiter.js'
import {
  getAdminAnime,
  getMaintainedAnime,
  saveAnimeOverride,
  saveStreamingStatus,
  suggestAnime,
} from '../services/adminAnimeService.js'
import { applyCsv, exportCsv, previewCsv } from '../services/csvService.js'
import { getBackupData } from '../services/exportService.js'
import { createLink, deleteLink, getLinksWithExpiry, updateLink } from '../services/linkService.js'
import { createPlatform, getAllPlatforms, savePlatform } from '../services/platformService.js'
import { getReportGroups, saveReportStatus } from '../services/reportService.js'
import { getTodoList, issueCodes, MAX_POPULAR_PAGE } from '../services/todoService.js'
import { createHttpError } from '../utils/httpError.js'
import { getCurrentSeason, toTaiwanTimeText } from '../utils/timeHelper.js'
import { parseChoice, parseInteger } from '../utils/validators.js'

const MAX_ID = 999_999_999
const EXPIRING_SOON_MS = 14 * 24 * 60 * 60 * 1000

export const adminRoutes = express.Router()

/** 檢查網址中的編號。 */
function parseId(value, label) {
  return parseInteger(value, { label, min: 1, max: MAX_ID })
}

/** 確認送來的內容是一個物件，後面才能安全讀取欄位。 */
function requireObjectBody(request, response, next) {
  const { body } = request
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw createHttpError(400, '送出的內容格式不正確')
  }
  next()
}

// 後台資料不可以被瀏覽器或中間的伺服器存成快取。
adminRoutes.use((request, response, next) => {
  response.set('Cache-Control', 'no-store')
  next()
})

// 登入：先限制次數，再檢查密碼
adminRoutes.post(
  '/login',
  loginLimiter,
  express.json({ limit: '2kb' }),
  requireObjectBody,
  (request, response) => {
    response.json(login(request.body.password))
  },
)

// 從這一行開始，下面所有 API 都要先登入。新的後台 API 一定要寫在它後面。
adminRoutes.use(requireAdmin)

// 寫入資料的 API 都會收到 JSON，在這裡統一讀取與檢查。
const readBody = [express.json({ limit: '50kb' }), requireObjectBody]

// 後台總覽的統計數字
adminRoutes.get('/overview', async (request, response) => {
  const now = Date.now()
  const counts = db
    .prepare(
      `
      SELECT
        (SELECT COUNT(*) FROM (
          SELECT anilist_id FROM anime_overrides
          UNION
          SELECT anilist_id FROM anime_streaming_links WHERE source = 'manual'
        )) AS maintainedCount,
        (SELECT COUNT(*) FROM anime_streaming_links AS links
          JOIN platforms ON platforms.id = links.platform_id
          WHERE links.is_available = 1 AND links.is_tw_confirmed = 1
            AND platforms.is_active = 1) AS linkCount,
        (SELECT COUNT(*) FROM anime_streaming_links AS links
          JOIN platforms ON platforms.id = links.platform_id
          WHERE links.is_available = 1 AND links.is_tw_confirmed = 0
            AND platforms.is_active = 1) AS unconfirmedCount,
        (SELECT COUNT(*) FROM anime_streaming_links
          WHERE is_available = 1 AND expire_at > @now AND expire_at <= @soon) AS expiringCount,
        (SELECT COUNT(*) FROM anime_reports WHERE status = 'open') AS openReportCount
    `,
    )
    .get({
      now: toTaiwanTimeText(new Date(now)),
      soon: toTaiwanTimeText(new Date(now + EXPIRING_SOON_MS)),
    })

  // 待補筆數需要 AniList。連不上時回傳 null，其他數字仍然可以顯示。
  let todo = null
  try {
    const result = await getTodoList({ scope: 'season', ...getCurrentSeason(), page: 1 })
    todo = { count: result.items.length, checkedCount: result.checkedCount }
  } catch (error) {
    console.warn(`無法計算待補筆數：${error.message}`)
  }

  response.json({ ...counts, todo })
})

/**
 * 檢查「範圍、年份、季度」，待補清單與 CSV 匯出共用。
 * @param {object} query 網址參數
 * @param {string[]} allowedScopes 允許的範圍
 */
function parseScope(query, allowedScopes) {
  const current = getCurrentSeason()
  const scope = parseChoice(query.scope, {
    label: '檢查範圍',
    allowed: allowedScopes,
    defaultValue: 'season',
  })
  const year = parseInteger(query.year, {
    label: '年份',
    min: 1990,
    max: current.year + 1,
    defaultValue: current.year,
  })
  const season = parseChoice(query.season, {
    label: '季度',
    allowed: ['WINTER', 'SPRING', 'SUMMER', 'FALL'],
    defaultValue: current.season,
  })
  return { scope, year, season }
}

// 待補清單：?scope=season&year=2026&season=FALL&page=1，或 ?scope=popular&page=1
adminRoutes.get('/todo', async (request, response) => {
  const filters = parseScope(request.query, ['season', 'popular'])
  const page = parseInteger(request.query.page, {
    label: '頁碼',
    min: 1,
    max: filters.scope === 'popular' ? MAX_POPULAR_PAGE : 20,
    defaultValue: 1,
  })

  response.json(await getTodoList({ ...filters, page }))
})

// 模糊關鍵字建議：?q=間諜
adminRoutes.get('/anime/suggest', async (request, response) => {
  response.json({ items: await suggestAnime(request.query.q) })
})

// 站長編輯過的動畫
adminRoutes.get('/anime-records', (request, response) => {
  response.json({ items: getMaintainedAnime() })
})

// 編輯單一動畫
adminRoutes.get('/anime/:anilistId', async (request, response) => {
  response.json(await getAdminAnime(parseId(request.params.anilistId, '動畫編號')))
})

adminRoutes.put('/anime/:anilistId', readBody, (request, response) => {
  saveAnimeOverride(parseId(request.params.anilistId, '動畫編號'), request.body)
  response.json({ message: '已儲存' })
})

adminRoutes.put('/anime/:anilistId/streaming-status', readBody, (request, response) => {
  response.json(saveStreamingStatus(parseId(request.params.anilistId, '動畫編號'), request.body))
})

// 平台連結與下架時間
adminRoutes.post('/anime/:anilistId/links', readBody, (request, response) => {
  const link = createLink(parseId(request.params.anilistId, '動畫編號'), request.body)
  response.status(201).json(link)
})

adminRoutes.put('/links/:linkId', readBody, (request, response) => {
  response.json(updateLink(parseId(request.params.linkId, '連結編號'), request.body))
})

adminRoutes.delete('/links/:linkId', (request, response) => {
  deleteLink(parseId(request.params.linkId, '連結編號'))
  response.json({ message: '已刪除' })
})

adminRoutes.get('/expiring', (request, response) => {
  response.json({ items: getLinksWithExpiry() })
})

// 訪客回報：?status=open
adminRoutes.get('/reports', (request, response) => {
  const status = parseChoice(request.query.status, {
    label: '處理狀態',
    allowed: ['open', 'resolved', 'dismissed'],
    defaultValue: 'open',
  })
  response.json({ items: getReportGroups(status) })
})

adminRoutes.put('/reports/status', readBody, (request, response) => {
  saveReportStatus(request.body)
  response.json({ message: '已更新' })
})

// CSV 批次修改：type 是 anime（動畫資料）或 links（平台連結）
function parseCsvType(request) {
  return parseChoice(request.params.type, { label: '報表類型', allowed: ['anime', 'links'] })
}

// 直接收下檔案的原始內容（位元組），才能檢查編碼是不是 UTF-8。
const readCsvFile = [
  express.raw({ type: 'text/csv', limit: '2mb' }),
  (request, response, next) => {
    if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
      throw createHttpError(400, '請選擇有內容的 CSV 檔案')
    }
    next()
  },
]

// 下載：?scope=season&year=2026&season=FALL&pages=1&issue=missing_title
adminRoutes.get('/csv/:type', async (request, response) => {
  const type = parseCsvType(request)
  const { query } = request
  const csvText = await exportCsv(type, {
    ...parseScope(query, ['season', 'popular', 'maintained']),
    // 每頁 50 部，依人氣排序：page 是從第幾頁開始，pages 是總共幾頁
    page: parseInteger(query.page, { label: '頁碼', min: 1, max: 20, defaultValue: 1 }),
    pages: parseInteger(query.pages, { label: '頁數', min: 1, max: 20, defaultValue: 1 }),
    // any 代表有任何一種問題就列出；all 代表不篩選
    issue: parseChoice(query.issue, {
      label: '問題',
      allowed: ['all', 'any', ...issueCodes],
      defaultValue: 'all',
    }),
  })
  response.type('text/csv').send(csvText)
})

// 預覽：只檢查與比對，不會寫入資料
adminRoutes.post('/csv/:type/preview', readCsvFile, (request, response) => {
  response.json(previewCsv(parseCsvType(request), request.body))
})

// 套用：重新檢查一次，全部正確才會寫入
adminRoutes.post('/csv/:type/import', readCsvFile, async (request, response) => {
  response.json(await applyCsv(parseCsvType(request), request.body))
})

// 匯出 JSON 備份。加上縮排，用記事本打開也看得清楚。
adminRoutes.get('/export', (request, response) => {
  response.type('application/json').send(JSON.stringify(getBackupData(), null, 2))
})

// 平台規則
adminRoutes.get('/platforms', (request, response) => {
  response.json({ items: getAllPlatforms() })
})

adminRoutes.post('/platforms', readBody, (request, response) => {
  createPlatform(request.body)
  response.status(201).json({ message: '已新增' })
})

adminRoutes.put('/platforms/:platformId', readBody, (request, response) => {
  savePlatform(parseId(request.params.platformId, '平台編號'), request.body)
  response.json({ message: '已儲存' })
})
