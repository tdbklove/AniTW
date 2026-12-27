// 站長登入：檢查密碼、產生 Token，並在每次呼叫後台 API 時檢查 Token。
// Token 的格式是「到期時間.簽名」。簽名必須知道 .env 的 JWT_SECRET 才算得出來，
// 所以別人改了到期時間，簽名就會對不上。

import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { createHttpError } from '../utils/httpError.js'

const TOKEN_LIFETIME_MS = 12 * 60 * 60 * 1000

/** 確認 .env 已設定密碼與簽名用的字串，沒設定好就不開放登入。 */
function assertConfigured() {
  const { ADMIN_PASSWORD, JWT_SECRET } = process.env
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8 || !JWT_SECRET || JWT_SECRET.length < 32) {
    throw createHttpError(
      503,
      '後台還沒設定完成：請在 .env 填寫至少 8 個字的 ADMIN_PASSWORD，以及至少 32 個字的 JWT_SECRET，再重新啟動',
    )
  }
}

/**
 * 比較兩段文字是否相同。
 * 一般的 === 遇到第一個不同的字就會停止，花費時間會透露猜對了幾個字；
 * timingSafeEqual 花費的時間固定。先做 SHA-256 是為了讓兩邊長度相同。
 */
function isSameText(first, second) {
  const hash = (text) => createHash('sha256').update(text).digest()
  return timingSafeEqual(hash(first), hash(second))
}

/** 計算簽名。加入密碼是為了讓「更換密碼」後，舊 Token 立刻失效。 */
function createSignature(expiresAt) {
  const key = `${process.env.JWT_SECRET}:${process.env.ADMIN_PASSWORD}`
  return createHmac('sha256', key).update(String(expiresAt)).digest('base64url')
}

/**
 * 檢查密碼並產生 Token。
 * @param {unknown} password 站長輸入的密碼
 * @returns {{ token: string, expiresAt: number }} Token 與到期時間（毫秒）
 */
export function login(password) {
  assertConfigured()

  if (typeof password !== 'string' || !isSameText(password, process.env.ADMIN_PASSWORD)) {
    throw createHttpError(401, '密碼不正確')
  }

  const expiresAt = Date.now() + TOKEN_LIFETIME_MS
  return { token: `${expiresAt}.${createSignature(expiresAt)}`, expiresAt }
}

/** Express middleware：Token 正確且沒過期，才能繼續使用後台 API。 */
export function requireAdmin(request, response, next) {
  assertConfigured()

  // 前端會送出「Authorization: Bearer 到期時間.簽名」。
  const match = request.get('Authorization')?.match(/^Bearer (\d{1,15})\.([\w-]+)$/)

  if (
    !match ||
    !isSameText(match[2], createSignature(match[1])) ||
    Number(match[1]) <= Date.now()
  ) {
    throw createHttpError(401, '登入已過期，請重新登入')
  }

  next()
}
