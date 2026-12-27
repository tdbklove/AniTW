// 前台與後台共用的資料檢查規則。規則只寫在這裡，避免不同 API 的標準不一致。

import { createHttpError } from './httpError.js'
import { toTaiwanTimeText } from './timeHelper.js'

export const REGION_CODES = ['TW', 'HK', 'MO']

// 平台 ID 只允許半形英文、數字、- 和 _，長度 1 到 64。
const externalIdPattern = /^[A-Za-z0-9_-]{1,64}$/

/**
 * 檢查平台 ID 格式。
 * @param {unknown} value 要檢查的內容
 * @returns {boolean} 格式是否正確
 */
export function isValidExternalId(value) {
  // 先確認是文字，避免有人傳入陣列或物件。
  return typeof value === 'string' && externalIdPattern.test(value)
}

/**
 * 把網址參數轉成指定範圍內的整數。
 * @param {unknown} value 網址參數，通常是文字
 * @param {object} options
 * @param {string} options.label 欄位名稱，用在錯誤訊息
 * @param {number} options.min 最小值
 * @param {number} options.max 最大值
 * @param {number} [options.defaultValue] 沒有填寫時的預設值；沒有設定代表必填
 * @returns {number} 檢查過的整數
 */
export function parseInteger(value, { label, min, max, defaultValue }) {
  if (value === undefined && defaultValue !== undefined) {
    return defaultValue
  }

  // 只接受純數字，避免「12abc」或「1e3」這類寫法被當成數字。
  const number = typeof value === 'string' && /^\d{1,9}$/.test(value) ? Number(value) : NaN

  if (!(number >= min && number <= max)) {
    throw createHttpError(400, `${label}必須是 ${min} 到 ${max} 的整數`)
  }
  return number
}

/**
 * 檢查內容是否在允許清單裡。
 * @param {unknown} value 要檢查的內容
 * @param {object} options
 * @param {string} options.label 欄位名稱，用在錯誤訊息
 * @param {string[]} options.allowed 允許的內容
 * @param {string} [options.defaultValue] 沒有填寫時的預設值
 * @returns {string} 檢查過的內容
 */
export function parseChoice(value, { label, allowed, defaultValue }) {
  if (value === undefined && defaultValue !== undefined) {
    return defaultValue
  }
  if (!allowed.includes(value)) {
    throw createHttpError(400, `${label}不正確`)
  }
  return value
}

/**
 * 檢查一般文字：去除前後空白，空白內容轉成 null。
 * @param {unknown} value 要檢查的內容
 * @param {object} options
 * @param {string} options.label 欄位名稱，用在錯誤訊息
 * @param {number} options.max 最多幾個字
 * @returns {string|null}
 */
export function parseText(value, { label, max }) {
  if (value === undefined || value === null) {
    return null
  }
  if (typeof value !== 'string') {
    throw createHttpError(400, `${label}必須是文字`)
  }

  const text = value.trim()
  if (text.length > max) {
    throw createHttpError(400, `${label}最多 ${max} 個字`)
  }
  return text || null
}

/** 檢查是／否欄位，只接受 true 或 false。 */
export function parseBoolean(value, label) {
  if (typeof value !== 'boolean') {
    throw createHttpError(400, `${label}必須是「是」或「否」`)
  }
  return value
}

/** 檢查地區清單，例如 ['TW', 'HK']；空陣列代表地區待確認。 */
export function parseRegions(value) {
  if (!Array.isArray(value) || value.some((region) => !REGION_CODES.includes(region))) {
    throw createHttpError(400, '地區只能選擇台灣、香港或澳門')
  }
  return value
}

/**
 * 檢查網址，只接受 http 或 https，避免存入 javascript: 這類危險連結。
 * @returns {string|null} 沒有填寫時回傳 null
 */
export function parseUrl(value, label) {
  const text = parseText(value, { label, max: 1000 })
  if (text && !(/^https?:\/\/\S+$/i.test(text) && URL.canParse(text))) {
    throw createHttpError(400, `${label}必須是 http:// 或 https:// 開頭的完整網址`)
  }
  return text
}

/**
 * 檢查下架時間，格式固定為 2026-12-31T23:59:00+08:00。
 * @returns {string|null} 沒有填寫時回傳 null，代表沒有期限
 */
export function parseExpireAt(value) {
  const text = parseText(value, { label: '下架時間', max: 25 })
  if (!text) {
    return null
  }

  // 轉換後再轉回來，內容必須一樣，才能抓出 2 月 30 日這種不存在的日期。
  const date = new Date(text)
  if (Number.isNaN(date.getTime()) || toTaiwanTimeText(date) !== text) {
    throw createHttpError(400, '下架時間不正確')
  }
  return text
}
