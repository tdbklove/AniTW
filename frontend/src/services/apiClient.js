// 前端所有 API 請求都從這裡送出，頁面不直接使用 fetch，方便統一處理錯誤。

/**
 * 向後端取得資料。
 * @param {string} path API 路徑，例如 /api/health
 * @returns {Promise<any>} 後端回傳的 JSON 資料
 * @throws {Error} 連線失敗或後端回傳錯誤時，message 是可以顯示給使用者的文字
 */
export async function getJson(path) {
  let response

  try {
    response = await fetch(path)
  } catch {
    // fetch 只有在網路中斷等情況才會直接失敗。
    throw new Error('無法連線到伺服器，請稍後再試')
  }

  // 後端沒啟動時，proxy 回傳的不是 JSON，所以解析失敗時先當成空值。
  const data = await response.json().catch(() => null)

  // fetch 遇到 404 或 500 不會自動報錯，必須自己檢查 response.ok。
  if (!response.ok || data === null) {
    throw new Error(data?.message || '伺服器沒有正常回應，請稍後再試')
  }

  return data
}
