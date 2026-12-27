// 檢查並儲存訪客的資料錯誤回報，也提供後台查看與處理。規則寫在 CLAUDE.md 4.1.2 與 4.3.2 節。
// 前端也會先檢查一次，但任何人都能跳過網頁直接呼叫 API，所以這裡才是真正的防線。

import { db } from '../db/database.js'
import { createHttpError } from '../utils/httpError.js'
import { isValidExternalId, parseChoice, REGION_CODES } from '../utils/validators.js'
import { chooseTitle, getLocalAnime } from './animeData.js'

const MAX_OPEN_REPORTS_PER_GROUP = 20
const infoFields = ['title', 'synopsis', 'cover', 'air_date']

// 每種問題類型允許的欄位。website 是隱藏的防機器人欄位，所有類型都可能出現。
const allowedFieldsByType = {
  link_broken: ['platformId'],
  removed: ['platformId'],
  wrong_id: ['platformId', 'suggestedExternalId'],
  missing_platform: ['platformId'],
  region: ['platformId', 'suggestedRegions'],
  info: ['infoField'],
}

const findAnimeId = db.prepare('SELECT 1 FROM anime WHERE anilist_id = ?')
const findActivePlatform = db.prepare('SELECT 1 FROM platforms WHERE id = ? AND is_active = 1')
// IS 可以比較空值；一般的 = 遇到 NULL 不會成立。
const countOpenReports = db.prepare(`
  SELECT COUNT(*) AS reportCount FROM anime_reports
  WHERE status = 'open' AND anilist_id = ? AND platform_id IS ? AND report_type = ?
`)
const insertReport = db.prepare(`
  INSERT INTO anime_reports (
    anilist_id, platform_id, report_type, suggested_external_id,
    suggested_region_tw, suggested_region_hk, suggested_region_mo, info_field
  ) VALUES (
    @anilistId, @platformId, @reportType, @suggestedExternalId,
    @regionTw, @regionHk, @regionMo, @infoField
  )
`)

/** 檢查地區是否為不重複、至少一個的地區代碼。 */
function isValidRegionList(regions) {
  return (
    Array.isArray(regions) &&
    regions.length > 0 &&
    new Set(regions).size === regions.length &&
    regions.every((region) => REGION_CODES.includes(region))
  )
}

/**
 * 檢查並儲存一筆回報。
 * @param {number} anilistId 動畫 ID
 * @param {unknown} body 訪客送來的內容，尚未檢查，不可信任
 * @throws {Error} 內容不合格時丟出 400 錯誤
 */
export function saveReport(anilistId, body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw createHttpError(400, '回報內容格式不正確')
  }

  // 真人看不到 website 欄位，有內容就是機器人。假裝成功，不讓它知道被擋下。
  if (body.website) {
    return
  }

  const { reportType } = body
  if (typeof reportType !== 'string' || !Object.hasOwn(allowedFieldsByType, reportType)) {
    throw createHttpError(400, '請選擇問題類型')
  }

  // 出現這個類型不該有的欄位就拒絕。
  const allowedFields = ['reportType', 'website', ...allowedFieldsByType[reportType]]
  if (Object.keys(body).some((field) => !allowedFields.includes(field))) {
    throw createHttpError(400, '回報內容包含不允許的欄位')
  }

  if (!findAnimeId.get(anilistId)) {
    throw createHttpError(400, '找不到要回報的動畫')
  }

  // info 類型與平台無關，其他類型都必須指定平台。
  const needsPlatform = allowedFieldsByType[reportType].includes('platformId')
  if (
    needsPlatform &&
    (!Number.isSafeInteger(body.platformId) || !findActivePlatform.get(body.platformId))
  ) {
    throw createHttpError(400, '請選擇平台')
  }

  if (reportType === 'wrong_id' && !isValidExternalId(body.suggestedExternalId)) {
    throw createHttpError(400, '正確 ID 只能輸入英文、數字、- 和 _，最多 64 字')
  }
  if (reportType === 'region' && !isValidRegionList(body.suggestedRegions)) {
    throw createHttpError(400, '請至少選擇一個正確地區')
  }
  if (reportType === 'info' && !infoFields.includes(body.infoField)) {
    throw createHttpError(400, '請選擇有誤的資料')
  }

  const platformId = needsPlatform ? body.platformId : null

  // 同樣的問題已經累積很多筆時就不再寫入，避免有人灌爆資料庫。
  const { reportCount } = countOpenReports.get(anilistId, platformId, reportType)
  if (reportCount >= MAX_OPEN_REPORTS_PER_GROUP) {
    return
  }

  // 只有 region 類型才存地區，其他類型保持空值。
  const getRegionValue = (region) =>
    reportType === 'region' ? Number(body.suggestedRegions.includes(region)) : null

  insertReport.run({
    anilistId,
    platformId,
    reportType,
    suggestedExternalId: body.suggestedExternalId ?? null,
    regionTw: getRegionValue('TW'),
    regionHk: getRegionValue('HK'),
    regionMo: getRegionValue('MO'),
    infoField: body.infoField ?? null,
  })
}

const findReports = db.prepare(`
  SELECT reports.*, platforms.name AS platform_name
  FROM anime_reports AS reports
  LEFT JOIN platforms ON platforms.id = reports.platform_id
  WHERE reports.status = ?
  ORDER BY reports.id DESC
  LIMIT 1000
`)
const updateReportStatus = db.prepare(`
  UPDATE anime_reports SET
    status = @status,
    resolved_at = CASE WHEN @status = 'open' THEN NULL ELSE CURRENT_TIMESTAMP END
  WHERE id = @id
`)

/** 取出一筆回報中訪客建議的內容；沒有建議的類型回傳 null。 */
function getSuggestedValue(report) {
  if (report.report_type === 'wrong_id') {
    return report.suggested_external_id
  }
  if (report.report_type === 'info') {
    return report.info_field
  }
  if (report.report_type === 'region') {
    return [
      report.suggested_region_tw && 'TW',
      report.suggested_region_hk && 'HK',
      report.suggested_region_mo && 'MO',
    ]
      .filter(Boolean)
      .join(',')
  }
  return null
}

/**
 * 取得回報清單。同一部動畫、同一平台、同一問題會合併成一筆並計算次數。
 * @param {string} status open / resolved / dismissed
 * @returns {object[]} 次數多的排在前面
 */
export function getReportGroups(status) {
  const groups = new Map()

  for (const report of findReports.all(status)) {
    const key = `${report.anilist_id}|${report.platform_id}|${report.report_type}`

    if (!groups.has(key)) {
      const anime = getLocalAnime(report.anilist_id)
      groups.set(key, {
        key,
        anilistId: report.anilist_id,
        title: chooseTitle(anime),
        titleNative: anime.title_native,
        coverImage: anime.cover_image,
        format: anime.format,
        seasonYear: anime.season_year,
        platformId: report.platform_id,
        platformName: report.platform_name,
        reportType: report.report_type,
        reportIds: [],
        suggestions: [],
        // 資料庫存的是 UTC，加上 Z 讓前端能正確轉成台灣時間。
        latestAt: `${report.created_at.replace(' ', 'T')}Z`,
      })
    }

    const group = groups.get(key)
    group.reportIds.push(report.id)

    // 計算每個建議值出現幾次，例如 ID 12345 有 3 個人建議。
    const value = getSuggestedValue(report)
    if (value) {
      const suggestion = group.suggestions.find((item) => item.value === value)
      if (suggestion) {
        suggestion.count += 1
      } else {
        group.suggestions.push({ value, count: 1 })
      }
    }
  }

  const groupList = [...groups.values()]
  groupList.forEach((group) => group.suggestions.sort((a, b) => b.count - a.count))
  return groupList.sort((a, b) => b.reportIds.length - a.reportIds.length)
}

/** 一次更新一組回報的狀態。 */
export function saveReportStatus(body) {
  const status = parseChoice(body.status, {
    label: '處理狀態',
    allowed: ['open', 'resolved', 'dismissed'],
  })
  const { ids } = body
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > 1000 ||
    !ids.every((id) => Number.isSafeInteger(id) && id > 0)
  ) {
    throw createHttpError(400, '請選擇要處理的回報')
  }

  db.transaction(() => {
    ids.forEach((id) => updateReportStatus.run({ id, status }))
  })()
}
