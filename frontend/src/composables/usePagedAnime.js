// 分頁載入的共用流程，由歷年總覽與排行榜使用。

import { onBeforeUnmount, ref } from 'vue'

// 暫存看過的清單，按「上一頁」回來時才能回到原本的位置。重新整理網頁就會清空。
const savedLists = new Map()
const MAX_SAVED_LISTS = 10

/** 產生這一筆瀏覽紀錄的識別文字。position 是 Vue Router 記錄的「第幾頁」。 */
function getHistoryKey() {
  return `${window.history.state?.position} ${window.location.href}`
}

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
  let historyKey = null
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

  /** 離開目前的清單前，先記住已經載入的內容。 */
  function saveList() {
    if (currentPage === 0) {
      return
    }
    savedLists.delete(historyKey)
    savedLists.set(historyKey, {
      items: items.value,
      hasNextPage: hasNextPage.value,
      currentPage,
    })
    // Map 會依加入的順序排列，所以第一個就是最舊的。
    if (savedLists.size > MAX_SAVED_LISTS) {
      savedLists.delete(savedLists.keys().next().value)
    }
  }

  /** 進入頁面或篩選條件改變時，從第 1 頁開始；按「上一頁」回來則恢復原本的清單。 */
  function reload() {
    saveList()
    historyKey = getHistoryKey()
    const savedList = savedLists.get(historyKey)
    if (savedList) {
      // 號碼加 1，讓還在路上的舊請求失效。
      latestRequestId += 1
      items.value = savedList.items
      hasNextPage.value = savedList.hasNextPage
      currentPage = savedList.currentPage
      isLoading.value = false
      errorMessage.value = ''
      return
    }

    items.value = []
    hasNextPage.value = false
    currentPage = 0
    return loadPage(1)
  }

  /** 載入下一頁；上次失敗時也可以用來重試同一頁。 */
  function loadMore() {
    return loadPage(currentPage + 1)
  }

  onBeforeUnmount(saveList)

  return { items, hasNextPage, isLoading, errorMessage, reload, loadMore }
}
