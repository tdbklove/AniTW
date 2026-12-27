// 代替前端呼叫 Bangumi API：動畫詳情頁用來補充中文標題、簡介與評分，後台用來搜尋中文名稱。
// 不可以在列表頁逐部呼叫，否則速度很慢，也容易被限制請求。

import { getWithCache } from './apiCache.js'
import { toSimplified, toTraditional } from '../utils/chineseConverter.js'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 取得 Bangumi 的補充資料。
 * @param {number} bangumiId Bangumi 作品 ID
 * @returns {Promise<object|null>} 整理後的資料；沒有資料或連線失敗時回傳 null
 */
export async function getBangumiDetail(bangumiId) {
  try {
    return await getWithCache(`bangumi:detail:${bangumiId}`, DAY_MS, async () => {
      const response = await fetch(`https://api.bgm.tv/v0/subjects/${bangumiId}`, {
        // Bangumi 要求每個程式提供可辨識的名稱。
        headers: { 'User-Agent': process.env.BANGUMI_USER_AGENT || 'AniTW/0.1' },
        signal: AbortSignal.timeout(8_000),
      })

      // 找不到作品也要存進快取，避免每次開頁都重新查詢。
      if (response.status === 404) {
        return null
      }
      if (!response.ok) {
        throw new Error(`Bangumi 回傳 HTTP ${response.status}`)
      }

      const subject = await response.json()
      return {
        title: toTraditional(subject.name_cn),
        synopsis: toTraditional(subject.summary?.replace(/\r\n/g, '\n').trim()),
        // 沒有人評分時，Bangumi 會給 0 分，要當成「尚無評分」。
        score: subject.rating?.score || null,
        ratingCount: subject.rating?.total ?? 0,
        url: `https://bangumi.tv/subject/${bangumiId}`,
      }
    })
  } catch (error) {
    // Bangumi 只是補充資料，失敗時詳情頁仍然可以顯示 AniList 的內容。
    console.warn(`無法取得 Bangumi 資料 ${bangumiId}：${error.message}`)
    return null
  }
}

/**
 * 用中文名稱搜尋 Bangumi，只給後台的關鍵字建議使用。
 * @param {string} keyword 中文關鍵字，繁體會先轉成簡體
 * @returns {Promise<number[]>} Bangumi ID，最多 20 個；失敗時回傳空陣列
 */
export async function searchBangumiIds(keyword) {
  const simplifiedKeyword = toSimplified(keyword)
  try {
    return await getWithCache(`bangumi:search:${simplifiedKeyword}`, DAY_MS, async () => {
      const response = await fetch('https://api.bgm.tv/v0/search/subjects?limit=20', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': process.env.BANGUMI_USER_AGENT || 'AniTW/0.1',
        },
        // type 2 代表動畫。
        body: JSON.stringify({ keyword: simplifiedKeyword, filter: { type: [2] } }),
        signal: AbortSignal.timeout(8_000),
      })
      if (!response.ok) {
        throw new Error(`Bangumi 回傳 HTTP ${response.status}`)
      }
      const { data } = await response.json()
      return (data ?? []).map((subject) => subject.id)
    })
  } catch (error) {
    console.warn(`無法搜尋 Bangumi：${error.message}`)
    return []
  }
}
