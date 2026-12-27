// 保存站長的登入 Token，放在瀏覽器的 localStorage，重新整理後仍然有效。

const STORAGE_KEY = 'anitw-admin-session'

/** 取得 Token；沒登入或已過期時回傳 null。 */
export function getAdminToken() {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return session?.expiresAt > Date.now() ? session.token : null
  } catch {
    return null
  }
}

/** 儲存登入結果。 */
export function saveAdminSession({ token, expiresAt }) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, expiresAt }))
}

/** 登出時清除 Token。 */
export function clearAdminSession() {
  localStorage.removeItem(STORAGE_KEY)
}
