// 限制同一個 IP 的請求次數：避免回報洗版，也避免有人一直猜站長密碼。
// IP 只暫時放在記憶體，不會寫進資料庫，伺服器重新啟動後就會清空。
// 部署到 Nginx 等反向代理後面時，必須正確設定 Express 的 trust proxy，
// 否則所有訪客都會被當成同一個 IP。

const WINDOW_MS = 10 * 60 * 1000

/**
 * 建立一個限制次數的 middleware，每個 middleware 各自計數。
 * @param {number} maxCount 10 分鐘內最多幾次
 * @param {string} message 超過次數時顯示的訊息
 * @returns {Function} Express middleware
 */
function createRateLimiter(maxCount, message) {
  // 鍵是 IP，值是 { count: 次數, resetAt: 重新計算的時間 }。
  const visitors = new Map()

  // 定期清掉過期紀錄。unref 代表這個計時器不會阻止程式結束。
  setInterval(() => {
    const now = Date.now()
    for (const [ip, visitor] of visitors) {
      if (visitor.resetAt <= now) {
        visitors.delete(ip)
      }
    }
  }, WINDOW_MS).unref()

  return (request, response, next) => {
    const now = Date.now()
    let visitor = visitors.get(request.ip)

    if (!visitor || visitor.resetAt <= now) {
      visitor = { count: 0, resetAt: now + WINDOW_MS }
      visitors.set(request.ip, visitor)
    }

    visitor.count += 1
    if (visitor.count > maxCount) {
      response.set('Retry-After', String(Math.ceil((visitor.resetAt - now) / 1000)))
      response.status(429).json({ message })
      return
    }

    next()
  }
}

export const reportLimiter = createRateLimiter(5, '回報次數太多，請 10 分鐘後再試')
export const loginLimiter = createRateLimiter(10, '登入次數太多，請 10 分鐘後再試')
