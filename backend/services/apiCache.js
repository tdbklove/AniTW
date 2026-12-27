// 外部 API 的快取工具，由 anilistProxy.js 與 bangumiProxy.js 使用。
// 快取存在 SQLite，所以重啟伺服器後仍然有效，可以減少對外部網站的請求。

import { db } from '../db/database.js'

const DAY_MS = 24 * 60 * 60 * 1000

const findCache = db.prepare(
  'SELECT response_json, expires_at FROM api_cache WHERE cache_key = ?'
)
const saveCache = db.prepare(`
  INSERT INTO api_cache (cache_key, response_json, expires_at) VALUES (?, ?, ?)
  ON CONFLICT (cache_key) DO UPDATE SET
    response_json = excluded.response_json,
    expires_at = excluded.expires_at
`)
const deleteOldCache = db.prepare('DELETE FROM api_cache WHERE expires_at < ?')

// 記錄「正在進行中」的請求。很多人同時開同一頁時，只會送出一次外部請求。
const pendingRequests = new Map()

/**
 * 先找快取，沒有或過期才真正抓資料。
 * @param {string} cacheKey 快取名稱，內容不同的查詢必須使用不同名稱
 * @param {number} lifetimeMs 快取有效時間（毫秒）
 * @param {() => Promise<any>} fetchData 真正抓取資料的函式
 * @returns {Promise<any>} 資料內容
 */
export async function getWithCache(cacheKey, lifetimeMs, fetchData) {
  const cached = findCache.get(cacheKey)
  if (cached && cached.expires_at > Date.now()) {
    return JSON.parse(cached.response_json)
  }

  if (!pendingRequests.has(cacheKey)) {
    const request = fetchData()
      .then((data) => {
        saveCache.run(cacheKey, JSON.stringify(data), Date.now() + lifetimeMs)
        // 順便清掉過期超過 7 天的舊快取，避免資料庫越來越大。
        deleteOldCache.run(Date.now() - 7 * DAY_MS)
        return data
      })
      .finally(() => pendingRequests.delete(cacheKey))
    pendingRequests.set(cacheKey, request)
  }

  try {
    return await pendingRequests.get(cacheKey)
  } catch (error) {
    // 外部網站故障時，寧可顯示稍舊的資料，也不要讓整頁無法使用。
    // 404 代表資料真的不存在，不能拿舊資料代替。
    if (cached && error.status !== 404) {
      console.warn(`外部 API 失敗，改用舊快取：${cacheKey}（${error.message}）`)
      return JSON.parse(cached.response_json)
    }
    throw error
  }
}
