// 網址條件改變時重新載入資料，由有篩選條件的頁面使用。

import { watch } from 'vue'
import { useRoute } from 'vue-router'

/**
 * @param {() => any} getValue 要監看的內容，例如 () => route.query.q
 * @param {() => void} onChange 內容改變時執行；進入頁面時也會先執行一次
 */
export function useRouteWatch(getValue, onChange) {
  const route = useRoute()
  const pageName = route.name

  watch(
    getValue,
    () => {
      // 離開頁面的瞬間網址也會改變，這時不需要再載入資料。
      if (route.name === pageName) {
        onChange()
      }
    },
    { immediate: true },
  )
}
