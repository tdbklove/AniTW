// 設定瀏覽器分頁上的標題，讓訪客開很多分頁時分得清楚。

import { toValue, watchEffect } from 'vue'

/**
 * @param {string | import('vue').Ref<string> | (() => string)} title
 * 固定文字、ref 或函式都可以；內容改變時標題會自動更新
 */
export function usePageTitle(title) {
  watchEffect(() => {
    const text = toValue(title)
    document.title = text ? `${text}｜AniTW` : 'AniTW 動畫情報站'
  })
}
