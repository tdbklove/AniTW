// 這是後端的啟動點：準備資料庫、設定 API，最後開始等待前端連線。

import express from 'express'
import { fileURLToPath } from 'node:url'
import { db } from './db/database.js'
import { seedPlatforms } from './db/seedPlatforms.js'
import { adminRoutes } from './routes/adminRoutes.js'
import { animeRoutes } from './routes/animeRoutes.js'

// 讀取專案根目錄的 .env。還沒建立時會使用預設值，所以找不到檔案不算錯誤。
try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)))
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error
  }
}

// 不使用常見的 PORT 這個名稱，避免被其他開發工具的設定蓋掉。
const BACKEND_PORT = Number(process.env.BACKEND_PORT) || 3000

const addedPlatformCount = seedPlatforms(db)
console.log(`資料庫準備完成，本次新增 ${addedPlatformCount} 個平台`)

const app = express()

// 不對外透露網站使用 Express。
app.disable('x-powered-by')

// 健康檢查：確認後端與資料庫是否正常。
app.get('/api/health', (request, response) => {
  const { platformCount } = db
    .prepare('SELECT COUNT(*) AS platformCount FROM platforms WHERE is_active = 1')
    .get()

  response.json({ status: 'ok', platformCount })
})

// 後台 API，除了登入以外都需要 Token
app.use('/api/admin', adminRoutes)

// 前台公開 API
app.use('/api', animeRoutes)

// 走到這裡代表前面沒有符合的 API。
app.use((request, response) => {
  response.status(404).json({ message: '找不到這個 API' })
})

// 統一處理錯誤：只顯示我們準備好的訊息，詳細內容只記在伺服器。
// Express 靠「四個參數」辨識錯誤處理函式，所以 next 沒用到也不能刪。
// eslint-disable-next-line no-unused-vars
app.use((error, request, response, next) => {
  if (error.isPublic) {
    response.status(error.status).json({ message: error.message })
    return
  }

  // 內容不是正確的 JSON 或太大時，Express 會給 4xx 狀態碼。
  if (error.status >= 400 && error.status < 500) {
    response.status(error.status).json({ message: '送出的內容格式不正確或太大' })
    return
  }

  console.error(error)
  response.status(500).json({ message: '伺服器發生錯誤，請稍後再試' })
})

// 只接受本機連線；開發時手機可透過前端（Vite）的 proxy 使用 API。
app.listen(BACKEND_PORT, '127.0.0.1', (error) => {
  if (error) {
    console.error(`後端啟動失敗，請確認連接埠 ${BACKEND_PORT} 沒有被其他程式使用`, error)
    process.exit(1)
  }
  console.log(`後端已啟動：http://127.0.0.1:${BACKEND_PORT}`)
})
