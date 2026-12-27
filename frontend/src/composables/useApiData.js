// 讀取一次性資料的共用流程：載入中、成功、失敗。首頁、搜尋與詳情等頁面都會使用。

import { ref } from 'vue'

/**
 * @param {() => Promise<any>} fetchData 真正取得資料的函式
 * @returns 畫面需要的狀態，以及可以重新執行的 load
 */
export function useApiData(fetchData) {
  const data = ref(null)
  const isLoading = ref(false)
  const errorMessage = ref('')
  const errorStatus = ref(null)

  // 每次載入給一個號碼。使用者快速切換條件時，只採用最後一次的結果，
  // 避免較慢的舊回應蓋掉新資料。
  let latestRequestId = 0

  async function load() {
    latestRequestId += 1
    const requestId = latestRequestId
    isLoading.value = true
    errorMessage.value = ''
    errorStatus.value = null

    try {
      const result = await fetchData()
      if (requestId === latestRequestId) {
        data.value = result
      }
    } catch (error) {
      if (requestId === latestRequestId) {
        data.value = null
        errorMessage.value = error.message
        errorStatus.value = error.status ?? null
      }
    } finally {
      if (requestId === latestRequestId) {
        isLoading.value = false
      }
    }
  }

  return { data, isLoading, errorMessage, errorStatus, load }
}
