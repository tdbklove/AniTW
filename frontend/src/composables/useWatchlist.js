// 想看清單，存在訪客自己瀏覽器的 localStorage，不會傳到伺服器。

import { ref } from 'vue'

const STORAGE_KEY = 'anitw-watchlist'

/** 讀取清單；資料損壞或瀏覽器禁止存取時，當成空清單。 */
function readSavedList() {
  try {
    const savedList = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(savedList)
      ? savedList.filter((anime) => Number.isInteger(anime?.anilistId))
      : []
  } catch {
    return []
  }
}

// 寫在函式外面，所有元件才會共用同一份清單。
const watchlist = ref(readSavedList())

// 在另一個分頁修改清單時，這個分頁也會同步。
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    watchlist.value = readSavedList()
  }
})

export function useWatchlist() {
  /** 這部動畫是否已經在清單裡。 */
  function isSaved(anilistId) {
    return watchlist.value.some((anime) => anime.anilistId === anilistId)
  }

  /**
   * 加入或移除動畫。
   * @returns {boolean} 是否成功存進瀏覽器
   */
  function toggle(anime) {
    const newList = isSaved(anime.anilistId)
      ? watchlist.value.filter((item) => item.anilistId !== anime.anilistId)
      : [
          // 只存卡片需要的基本資料；平台會變動，所以不存。
          {
            anilistId: anime.anilistId,
            title: anime.title,
            coverImage: anime.coverImage,
            format: anime.format,
            seasonYear: anime.seasonYear,
            averageScore: anime.averageScore,
          },
          ...watchlist.value,
        ]

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newList))
    } catch {
      // 無痕模式或空間已滿時可能無法儲存，畫面就維持原狀。
      return false
    }

    watchlist.value = newList
    return true
  }

  return { watchlist, isSaved, toggle }
}
