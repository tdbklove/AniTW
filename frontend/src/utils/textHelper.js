// 把 API 的英文代碼與數字，轉成容易閱讀的中文。

const formatLabels = {
  TV: 'TV 動畫',
  TV_SHORT: '短篇動畫',
  MOVIE: '劇場版',
  OVA: 'OVA',
  ONA: '網路動畫',
  SPECIAL: '特別篇',
  MUSIC: '音樂影片',
}

const statusLabels = {
  RELEASING: '播出中',
  FINISHED: '已完結',
  NOT_YET_RELEASED: '尚未播出',
  CANCELLED: '已取消',
  HIATUS: '暫停播出',
}

const sourceLabels = {
  ORIGINAL: '原創',
  MANGA: '漫畫',
  WEB_MANGA: '網路漫畫',
  LIGHT_NOVEL: '輕小說',
  WEB_NOVEL: '網路小說',
  NOVEL: '小說',
  VISUAL_NOVEL: '視覺小說',
  VIDEO_GAME: '電玩',
  GAME: '遊戲',
  DOUJINSHI: '同人誌',
  ANIME: '動畫',
  LIVE_ACTION: '真人作品',
  COMIC: '漫畫',
  MULTIMEDIA_PROJECT: '跨媒體企劃',
  PICTURE_BOOK: '繪本',
  OTHER: '其他',
}

const genreLabels = {
  Action: '動作',
  Adventure: '冒險',
  Comedy: '喜劇',
  Drama: '劇情',
  Ecchi: '輕度性感',
  Fantasy: '奇幻',
  Horror: '恐怖',
  'Mahou Shoujo': '魔法少女',
  Mecha: '機器人',
  Music: '音樂',
  Mystery: '推理',
  Psychological: '心理',
  Romance: '戀愛',
  'Sci-Fi': '科幻',
  'Slice of Life': '日常',
  Sports: '運動',
  Supernatural: '超自然',
  Thriller: '驚悚',
}

// 找不到對應中文時顯示原本的文字，避免畫面出現空白。
export const getFormatLabel = (format) => formatLabels[format] ?? format ?? '類型未定'
export const getStatusLabel = (status) => statusLabels[status] ?? '狀態未定'
export const getSourceLabel = (source) => sourceLabels[source] ?? '未提供'
export const getGenreLabel = (genre) => genreLabels[genre] ?? genre

/** 在數字加上千分位，例如 511485 變成 511,485。 */
export function formatNumber(number) {
  return Number(number).toLocaleString('zh-TW')
}

/**
 * 把 AniList 的日期轉成中文；只有年份或月份時，也只顯示已知的部分。
 * @param {{ year: number|null, month: number|null, day: number|null }} date
 */
export function formatPartialDate(date) {
  if (!date?.year) {
    return '未公布'
  }
  const month = date.month ? ` ${date.month} 月` : ''
  const day = date.month && date.day ? ` ${date.day} 日` : ''
  return `${date.year} 年${month}${day}`
}

/** 把時間轉成台灣時間，例如「1月3日 23:00」。 */
export function formatTaiwanTime(time) {
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(time))
}

/** 移除平台名稱括號裡的補充說明，讓卡片文字比較短。 */
export function getShortPlatformName(name) {
  return name.replace(/（.*?）/g, '').trim()
}

/** 只取時間，例如「23:30」。airingAt 是 AniList 提供的秒數。 */
export function formatAiringTime(airingAt) {
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(airingAt * 1000))
}

/**
 * 把一部動畫的台灣平台整理成一句短文字，卡片、首頁與節目表共用。
 * @param {object} anime 動畫資料；想看清單沒有平台資料，會回傳空字串
 * @returns {string} 例如「巴哈姆特動畫瘋、木棉花 Muse TW」
 */
export function getPlatformText({ streamingStatus, links }) {
  if (streamingStatus === 'available') {
    // Set 用來去除重複名稱，例如同一平台有國語版與日語版兩個連結。
    const names = [...new Set(links.map((link) => getShortPlatformName(link.platformName)))]
    return names.length > 2 ? `${names[0]}等 ${names.length} 個平台` : names.join('、')
  }

  const messages = {
    none_confirmed: '台灣沒有已知的正版平台',
    unknown: '平台資料整理中',
  }
  return messages[streamingStatus] ?? ''
}
