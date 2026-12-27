// 前端所有 API 請求都從這裡送出，頁面不直接使用 fetch，方便統一處理錯誤。

/**
 * 送出請求並取得 JSON，由 getJson、postJson 與 adminApi.js 共用。
 * @throws {Error} 連線失敗或後端回傳錯誤時，message 是可以顯示給使用者的文字
 */
export async function requestJson(path, options) {
  const response = await sendRequest(path, options)

  // 後端沒啟動時，proxy 回傳的不是 JSON，所以解析失敗時先當成空值。
  const data = await response.json().catch(() => null)

  // fetch 遇到 404 或 500 不會自動報錯，必須自己檢查 response.ok。
  if (!response.ok || data === null) {
    throw createResponseError(response, data)
  }

  return data
}

/** 送出請求並取得檔案內容，用來下載 CSV。錯誤的處理方式和 requestJson 相同。 */
export async function requestFile(path, options) {
  const response = await sendRequest(path, options)
  if (!response.ok) {
    throw createResponseError(response, await response.json().catch(() => null))
  }
  return response.blob()
}

async function sendRequest(path, options) {
  try {
    return await fetch(path, options)
  } catch {
    // fetch 只有在網路中斷等情況才會直接失敗。
    throw new Error('無法連線到伺服器，請檢查網路後再試')
  }
}

function createResponseError(response, data) {
  const error = new Error(data?.message || '伺服器沒有正常回應，請稍後再試')
  error.status = response.status
  return error
}

/**
 * 向後端取得資料。
 * @param {string} path API 路徑，例如 /api/anime/season
 * @param {object} query 網址參數；空白的項目會自動略過
 * @returns {Promise<any>} 後端回傳的 JSON 資料
 */
export function getJson(path, query = {}) {
  return requestJson(buildPath(path, query))
}

/** 把查詢條件接到網址後面，例如 /api/todo?page=2。 */
export function buildPath(path, query) {
  const usedEntries = Object.entries(query).filter(
    ([, value]) => value !== undefined && value !== null && value !== '',
  )
  // URLSearchParams 會自動處理中文與特殊符號的編碼。
  const queryText = new URLSearchParams(usedEntries).toString()
  return queryText ? `${path}?${queryText}` : path
}

/** 送出 JSON 資料給後端，例如訪客回報。 */
export function postJson(path, body) {
  return requestJson(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
