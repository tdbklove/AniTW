// 計算距離下架還有幾天，並決定倒數徽章的文字與顏色。

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/** 把時間換算成「台灣的第幾天」，同一天的時間會得到相同數字。 */
function getTaiwanDayNumber(timestamp) {
  return Math.floor((timestamp + 8 * HOUR_MS) / DAY_MS)
}

/**
 * 取得倒數資訊。天數用「日期相差幾天」計算，不是滿 24 小時才算一天，
 * 所以明天凌晨下架會顯示「剩 1 天」，比較符合一般人的理解。
 * @param {string} expireAt 含時區的下架時間，例如 2026-12-31T23:59:00+08:00
 * @param {number} now 目前時間（毫秒），測試時可以指定
 * @returns {{ label: string, badgeClass: string, isExpired: boolean }}
 */
export function getCountdown(expireAt, now = Date.now()) {
  const expireTime = new Date(expireAt).getTime()

  if (expireTime <= now) {
    return { label: '已到期', badgeClass: 'text-bg-secondary', isExpired: true }
  }

  const remainingDays = getTaiwanDayNumber(expireTime) - getTaiwanDayNumber(now)
  const label = remainingDays === 0 ? '今天下架' : `剩 ${remainingDays} 天`

  let badgeClass = 'text-bg-info'
  if (remainingDays <= 3) {
    badgeClass = 'text-bg-danger'
  } else if (remainingDays <= 14) {
    badgeClass = 'text-bg-warning'
  }

  return { label, badgeClass, isExpired: false }
}
