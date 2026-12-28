// 處理台灣時間與動畫季度。不依賴主機的時區，部署到國外也能算出一樣的結果。

const DAY_MS = 24 * 60 * 60 * 1000
const TAIWAN_OFFSET_MS = 8 * 60 * 60 * 1000

/**
 * 把時間轉成固定的台灣時間文字，例如 2026-12-31T23:59:00+08:00。
 * 資料庫的 expire_at 也是這個格式，所以可以直接用文字比較先後。
 * @param {Date} date 要轉換的時間
 * @returns {string} 台灣時間文字
 */
export function toTaiwanTimeText(date) {
  // toISOString 固定輸出 UTC，先加 8 小時，再把結尾換成 +08:00。
  const shiftedDate = new Date(date.getTime() + TAIWAN_OFFSET_MS)
  return `${shiftedDate.toISOString().slice(0, 19)}+08:00`
}

/**
 * 取得目前的動畫季度（以台灣時間為準）。
 * @param {Date} date 要判斷的時間，預設為現在
 * @returns {{ year: number, season: string }} 例如 { year: 2026, season: 'FALL' }
 */
export function getCurrentSeason(date = new Date()) {
  const [year, month] = toTaiwanTimeText(date).split('-').map(Number)
  const seasons = ['WINTER', 'SPRING', 'SUMMER', 'FALL']
  // 每 3 個月一季：1–3 月是第 0 個，4–6 月是第 1 個，依此類推。
  return { year, season: seasons[Math.floor((month - 1) / 3)] }
}

/**
 * 取得這一週的七天（台灣時間，週一到週日）。
 * @param {Date} now 要判斷的時間，預設為現在
 * @returns {{ date: string, isToday: boolean, startAt: number, endAt: number }[]}
 * date 例如 2026-12-27；startAt 與 endAt 是當天開始與結束的時間（秒）
 */
export function getCurrentWeek(now = new Date()) {
  const today = toTaiwanTimeText(now).slice(0, 10)
  const todayStart = new Date(`${today}T00:00:00+08:00`).getTime()
  // getUTCDay 的 0 是週日，換算成「距離週一幾天」：週一是 0，週日是 6。
  const daysFromMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7

  return Array.from({ length: 7 }, (_, index) => {
    const dayStart = todayStart + (index - daysFromMonday) * DAY_MS
    return {
      date: toTaiwanTimeText(new Date(dayStart)).slice(0, 10),
      isToday: index === daysFromMonday,
      startAt: dayStart / 1000,
      endAt: (dayStart + DAY_MS) / 1000,
    }
  })
}
