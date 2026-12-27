// 動畫季度工具：判斷目前季度，並產生年份與季節選單。

// 陣列順序就是一年中的順序，每 3 個月一季。
export const seasonOptions = [
  { value: 'WINTER', label: '冬番', months: '1–3 月' },
  { value: 'SPRING', label: '春番', months: '4–6 月' },
  { value: 'SUMMER', label: '夏番', months: '7–9 月' },
  { value: 'FALL', label: '秋番', months: '10–12 月' },
]

/**
 * 取得目前的年份與季度。固定使用台灣時間，海外訪客看到的季度也會一致。
 * @returns {{ year: number, season: string }} 例如 { year: 2026, season: 'FALL' }
 */
export function getCurrentSeason() {
  const taiwanTime = new Date(Date.now() + 8 * 60 * 60 * 1000)
  return {
    year: taiwanTime.getUTCFullYear(),
    // getUTCMonth 從 0 開始，所以 0–2 是冬番、3–5 是春番。
    season: seasonOptions[Math.floor(taiwanTime.getUTCMonth() / 3)].value,
  }
}

/** 取得「2026 秋番」這樣的文字。 */
export function getSeasonLabel(year, season) {
  const option = seasonOptions.find((item) => item.value === season)
  return `${year} ${option?.label ?? ''}`.trim()
}

/** 產生年份選單，從明年到 1990 年；明年是為了查看已公布的新番。 */
export function getYearOptions() {
  const newestYear = getCurrentSeason().year + 1
  return Array.from({ length: newestYear - 1990 + 1 }, (_, index) => newestYear - index)
}
