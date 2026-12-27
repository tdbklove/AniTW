// 後台頁面專用的 API 請求：自動帶上登入 Token，登入過期時回到登入頁。

import { router } from '../router/index.js'
import { clearAdminSession, getAdminToken } from './adminSession.js'
import { buildPath, requestFile, requestJson } from './apiClient.js'

/**
 * @param {string} method GET / POST / PUT / DELETE
 * @param {string} path /api/admin 後面的路徑，例如 /todo
 * @param {object} [options]
 * @param {BodyInit} [options.body] 要送出的內容
 * @param {string} [options.contentType] 內容的格式
 * @param {Function} [options.request] 讀取結果的方式：requestJson 或 requestFile
 */
async function requestAdmin(method, path, { body, contentType, request = requestJson } = {}) {
  const headers = { Authorization: `Bearer ${getAdminToken()}` }
  if (contentType) {
    headers['Content-Type'] = contentType
  }

  try {
    return await request(`/api/admin${path}`, { method, headers, body })
  } catch (error) {
    if (error.status === 401) {
      clearAdminSession()
      router.push({
        path: '/admin-login',
        query: { redirect: router.currentRoute.value.fullPath },
      })
    }
    throw error
  }
}

/** 把要送出的資料轉成 JSON。 */
function toJson(body) {
  return { body: JSON.stringify(body), contentType: 'application/json' }
}

export const adminApi = {
  get: (path, query = {}) => requestAdmin('GET', buildPath(path, query)),
  post: (path, body) => requestAdmin('POST', path, toJson(body)),
  put: (path, body) => requestAdmin('PUT', path, toJson(body)),
  delete: (path) => requestAdmin('DELETE', path),
  // 直接送出檔案內容，不包成 JSON。
  uploadCsv: (path, body) => requestAdmin('POST', path, { body, contentType: 'text/csv' }),
}

/**
 * 下載 CSV 報表。因為需要帶 Token，不能只用一般的連結下載。
 * @param {string} type anime（動畫資料）或 links（平台連結）
 * @param {object} query 範圍與篩選條件
 */
export async function downloadCsv(type, query) {
  const file = await requestAdmin('GET', buildPath(`/csv/${type}`, query), {
    request: requestFile,
  })

  // 建立暫時的連結並自動點擊，瀏覽器就會開始下載。
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  const today = new Date().toLocaleDateString('sv-SE')
  link.download = `AniTW-${type === 'anime' ? '動畫資料' : '平台連結'}-${today}.csv`
  link.click()
  // 稍後再釋放記憶體，避免瀏覽器還沒開始下載就失效。
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
