// 建立「可以顯示給使用者看」的錯誤，由 routes 與 services 使用。
// server.js 只會把這種錯誤的文字傳給前端，其他錯誤一律顯示通用訊息。

/**
 * @param {number} status HTTP 狀態碼，例如 400 代表輸入有誤、404 代表找不到
 * @param {string} message 顯示給使用者的繁體中文訊息
 * @returns {Error} 帶有 status 與 isPublic 的錯誤
 */
export function createHttpError(status, message) {
  const error = new Error(message)
  error.status = status
  error.isPublic = true
  return error
}
