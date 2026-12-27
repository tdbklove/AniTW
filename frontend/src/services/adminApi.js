// 後台頁面專用的 API 請求：自動帶上登入 Token，登入過期時回到登入頁。

import { router } from '../router/index.js'
import { clearAdminSession, getAdminToken } from './adminSession.js'
import { buildPath, requestJson } from './apiClient.js'

/**
 * @param {string} method GET / POST / PUT / DELETE
 * @param {string} path /api/admin 後面的路徑，例如 /todo
 * @param {object} [body] 要送出的資料
 */
async function requestAdmin(method, path, body) {
  const options = { method, headers: { Authorization: `Bearer ${getAdminToken()}` } }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  try {
    return await requestJson(`/api/admin${path}`, options)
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

export const adminApi = {
  get: (path, query = {}) => requestAdmin('GET', buildPath(path, query)),
  post: (path, body) => requestAdmin('POST', path, body),
  put: (path, body) => requestAdmin('PUT', path, body),
  delete: (path) => requestAdmin('DELETE', path),
}
