// 前台與後台共用的資料檢查規則。規則只寫在這裡，避免不同 API 的標準不一致。

import { createHttpError } from './httpError.js'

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
