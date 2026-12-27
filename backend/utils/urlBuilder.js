// 這個檔案負責兩件事：把平台 ID 組成觀看網址，以及從觀看網址反推平台 ID。
// Phase 2 的 API 與 Phase 4 的後台都會使用。
// 平台改網址格式時，只要改資料庫裡的範本，不用修改這裡的程式。

/**
 * 依照 3 層優先順序產生觀看網址。
 * @param {object} options
 * @param {string|null} options.customUrl 站長另外指定的完整網址
 * @param {string|null} options.externalId 動畫在該平台的 ID
 * @param {string} options.animeTitle 動畫標題，找不到 ID 時用來搜尋
 * @param {string|null} options.watchUrlTemplate 含 {id} 的觀看網址範本
 * @param {string|null} options.searchUrlTemplate 含 {keyword} 的搜尋網址範本
 * @returns {string|null} 完整網址；資料不足時回傳 null
 */
export function buildWatchUrl({
  customUrl,
  externalId,
  animeTitle,
  watchUrlTemplate,
  searchUrlTemplate,
}) {
  // 第 1 層：有指定完整網址就直接使用。
  if (customUrl) {
    return customUrl
  }

  // 第 2 層：把 {id} 換成平台 ID。
  // encodeURIComponent 會把特殊符號轉成網址安全的格式。
  // 第二個參數寫成函式，是為了避免內容裡的 $ 被 replace 當成特殊符號。
  if (externalId && watchUrlTemplate) {
    return watchUrlTemplate.replace('{id}', () => encodeURIComponent(externalId))
  }

  // 第 3 層：沒有 ID，就連到平台的搜尋頁。
  if (animeTitle && searchUrlTemplate) {
    return searchUrlTemplate.replace('{keyword}', () => encodeURIComponent(animeTitle))
  }

  return null
}

/**
 * 從觀看網址反推平台 ID，例如從 https://www.netflix.com/title/81511410 取得 81511410。
 * @param {string} url 要解析的網址
 * @param {string|null} watchUrlTemplate 該平台含 {id} 的觀看網址範本
 * @returns {string|null} 平台 ID；網址不符合範本時回傳 null
 */
export function extractExternalId(url, watchUrlTemplate) {
  if (!url || !watchUrlTemplate?.includes('{id}')) {
    return null
  }

  // 範本裡的 . 和 ? 在正規表示式有特殊意義，要先加上反斜線變成普通文字。
  const [textBeforeId, textAfterId] = watchUrlTemplate
    .split('{id}')
    .map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

  // 結尾的 / 有沒有都可以，後面也允許接其他參數（? & #）。
  const ending = textAfterId.replace(/\/$/, '')
  const pattern = new RegExp(`^${textBeforeId}([^/?&#]+?)${ending}/?(?:[?&#].*)?$`)
  const match = url.trim().match(pattern)

  if (!match) {
    return null
  }

  // 網址編碼不完整（例如只有一個 %）時 decode 會出錯，這時視為無法解析。
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}
