// 後台的平台規則：讀取、新增與修改平台字典。由 adminRoutes.js 使用。

import { db } from '../db/database.js'
import { createHttpError } from '../utils/httpError.js'
import {
  parseBoolean,
  parseChoice,
  parseRegions,
  parseText,
  parseUrl,
} from '../utils/validators.js'

const colorOptions = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark']

const findAllPlatforms = db.prepare('SELECT * FROM platforms ORDER BY sort_order, id')
const insertPlatform = db.prepare(`
  INSERT INTO platforms (
    name, short_code, color, default_region_tw, default_region_hk, default_region_mo,
    watch_url_template, id_hint, search_url_template, notice_url, notice_note,
    sort_order, is_active
  ) VALUES (
    @name, @shortCode, @color, @regionTw, @regionHk, @regionMo,
    @watchUrlTemplate, @idHint, @searchUrlTemplate, @noticeUrl, @noticeNote,
    @sortOrder, @isActive
  )
`)
// short_code 是匯入程式辨認平台的依據，建立後就不能修改。
const updatePlatform = db.prepare(`
  UPDATE platforms SET
    name = @name, color = @color,
    default_region_tw = @regionTw, default_region_hk = @regionHk, default_region_mo = @regionMo,
    watch_url_template = @watchUrlTemplate, id_hint = @idHint,
    search_url_template = @searchUrlTemplate,
    notice_url = @noticeUrl, notice_note = @noticeNote,
    sort_order = @sortOrder, is_active = @isActive
  WHERE id = @id
`)

/** 取得所有平台，包含已停用的平台與網址規則。 */
export function getAllPlatforms() {
  return findAllPlatforms.all().map((platform) => ({
    id: platform.id,
    name: platform.name,
    shortCode: platform.short_code,
    color: platform.color,
    defaultRegions: [
      platform.default_region_tw && 'TW',
      platform.default_region_hk && 'HK',
      platform.default_region_mo && 'MO',
    ].filter(Boolean),
    watchUrlTemplate: platform.watch_url_template,
    idHint: platform.id_hint,
    searchUrlTemplate: platform.search_url_template,
    noticeUrl: platform.notice_url,
    noticeNote: platform.notice_note,
    sortOrder: platform.sort_order,
    isActive: platform.is_active === 1,
  }))
}

/** 檢查網址範本：必須是完整網址，而且剛好包含一個指定的符號，例如 {id}。 */
function parseTemplate(value, label, placeholder) {
  const template = parseUrl(value, label)
  if (template && template.split(placeholder).length !== 2) {
    throw createHttpError(400, `${label}必須包含一個 ${placeholder}`)
  }
  return template
}

/** 檢查表單內容，並轉成資料庫欄位。 */
function validatePlatform(body) {
  const name = parseText(body.name, { label: '平台名稱', max: 50 })
  if (!name) {
    throw createHttpError(400, '請填寫平台名稱')
  }
  if (!Number.isInteger(body.sortOrder) || Math.abs(body.sortOrder) > 9999) {
    throw createHttpError(400, '排序必須是整數')
  }

  const regions = parseRegions(body.defaultRegions)
  return {
    name,
    color: parseChoice(body.color, { label: '顏色', allowed: colorOptions }),
    regionTw: Number(regions.includes('TW')),
    regionHk: Number(regions.includes('HK')),
    regionMo: Number(regions.includes('MO')),
    watchUrlTemplate: parseTemplate(body.watchUrlTemplate, '觀看網址範本', '{id}'),
    idHint: parseText(body.idHint, { label: 'ID 填寫提示', max: 300 }),
    searchUrlTemplate: parseTemplate(body.searchUrlTemplate, '搜尋網址範本', '{keyword}'),
    noticeUrl: parseUrl(body.noticeUrl, '公告網址'),
    noticeNote: parseText(body.noticeNote, { label: '公告備註', max: 300 }),
    sortOrder: body.sortOrder,
    isActive: Number(parseBoolean(body.isActive, '啟用')),
  }
}

/** 執行寫入；名稱或代碼重複時，改成容易理解的訊息。 */
function runWrite(statement, values) {
  try {
    return statement.run(values)
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw createHttpError(409, '平台名稱或代碼已經存在')
    }
    throw error
  }
}

/** 新增平台。 */
export function createPlatform(body) {
  const shortCode = body.shortCode
  if (typeof shortCode !== 'string' || !/^[a-z0-9_]{2,30}$/.test(shortCode)) {
    throw createHttpError(400, '平台代碼只能使用小寫英文、數字和 _，長度 2 到 30')
  }
  runWrite(insertPlatform, { ...validatePlatform(body), shortCode })
}

/** 修改平台。 */
export function savePlatform(platformId, body) {
  const result = runWrite(updatePlatform, { ...validatePlatform(body), id: platformId })
  if (result.changes === 0) {
    throw createHttpError(404, '找不到這個平台')
  }
}
