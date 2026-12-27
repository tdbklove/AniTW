// 後台頁面共用的文字對照與時間轉換。

export const issueLabels = {
  missing_title: '缺繁中標題',
  missing_platform: '缺台灣平台',
  tw_unconfirmed: '台灣待確認',
  link_expired: '連結已過期',
  needs_recheck: '需要複查',
}

export const reportTypeLabels = {
  link_broken: '連結打不開或連錯作品',
  removed: '平台已下架',
  wrong_id: '平台 ID 有誤',
  missing_platform: '有平台沒列出',
  tw_unavailable: '台灣無法觀看',
  info: '作品資料有誤',
}

export const infoFieldLabels = {
  title: '標題',
  synopsis: '簡介',
  cover: '封面',
  air_date: '播出時間',
}

export const accessTypeOptions = ['免費', '免費含廣告', '會員搶先', '訂閱', '單集購買']

/** 資料庫格式轉成日期時間輸入框的格式：2026-12-31T23:59:00+08:00 → 2026-12-31T23:59。 */
export function toInputTime(expireAt) {
  return expireAt?.slice(0, 16) ?? ''
}

/** 日期時間輸入框的內容一律視為台灣時間；沒有填寫時回傳 null。 */
export function toExpireAt(inputTime) {
  return inputTime ? `${inputTime.slice(0, 16)}:00+08:00` : null
}
