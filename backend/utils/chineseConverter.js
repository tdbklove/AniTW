// 繁簡轉換工具：把 Bangumi 的簡體轉成台灣繁體，並讓搜尋同時支援繁體與簡體。

import { Converter } from 'opencc-js'

// twp 除了轉換字形，也會把部分用語換成台灣說法，例如「软件」變成「軟體」。
const convertToTaiwanese = Converter({ from: 'cn', to: 'twp' })
const convertToSimplified = Converter({ from: 'tw', to: 'cn' })

/**
 * @param {string|null|undefined} text 簡體中文
 * @returns {string|null} 台灣繁體；沒有內容時回傳 null
 */
export function toTraditional(text) {
  return text ? convertToTaiwanese(text) : null
}

/**
 * @param {string} text 繁體中文
 * @returns {string} 簡體中文
 */
export function toSimplified(text) {
  return convertToSimplified(text)
}

/**
 * 產生搜尋用的關鍵字組合，例如「間諜」會得到「間諜」與「间谍」。
 * @param {string} keyword 使用者輸入的關鍵字
 * @returns {string[]} 不重複的關鍵字
 */
export function getKeywordVariants(keyword) {
  // Set 會自動去除重複，例如英文關鍵字轉換後都一樣。
  return [...new Set([keyword, convertToSimplified(keyword), convertToTaiwanese(keyword)])]
}
