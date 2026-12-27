// 「載入更多」的共用流程，由歷年總覽與排行榜使用。

import { ref } from 'vue'

/**
 * @param {(page: number) => Promise<{ items: object[], hasNextPage: boolean }>} fetchPage
 * 依頁碼取得資料的函式
 */
export function usePagedAnime(fetchPage) {
  const items = ref([])
  const hasNextPage = ref(false)
  const isLoading = ref(false)
  const errorMessage = ref('')
  let currentPage = 0
  // 只採用最後一次請求的結果，原因與 useApiData 相同。
  let latestRequestId = 0

  async function loadPage(page) {
    latestRequestId += 1
    const requestId = latestRequestId
    isLoading.value = true
    errorMessage.value = ''

    try {
      const result = await fetchPage(page)
      if (requestId !== latestRequestId) {
        return
      }

      // 排名可能在兩次載入之間變動，所以略過已經顯示的動畫，避免重複。
      const shownIds = new Set(items.value.map((anime) => anime.anilistId))
      items.value.push(...result.items.filter((anime) => !shownIds.has(anime.anilistId)))
      hasNextPage.value = result.hasNextPage
      currentPage = page
    } catch (error) {
      if (requestId === latestRequestId) {
        errorMessage.value = error.message
      }
    } finally {
      if (requestId === latestRequestId) {
        isLoading.value = false
      }
    }
  }

  /** 篩選條件改變時，清空清單並從第 1 頁重新開始。 */
  function reload() {
    items.value = []
    hasNextPage.value = false
    currentPage = 0
    return loadPage(1)
  }

  /** 載入下一頁；上次失敗時也可以用來重試同一頁。 */
  function loadMore() {
    return loadPage(currentPage + 1)
  }

  return { items, hasNextPage, isLoading, errorMessage, reload, loadMore }
}
