// 把 AniList 簡介裡的 HTML 轉成純文字，前端就能安全顯示，不需要使用 v-html。

const htmlEntities = {
  '&quot;': '"',
  '&#039;': "'",
  '&#39;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&ldquo;': '“',
  '&rdquo;': '”',
  '&amp;': '&',
}

/**
 * @param {string|null} html 可能含有 HTML 標籤的文字
 * @returns {string|null} 純文字，保留換行；沒有內容時回傳 null
 */
export function htmlToText(html) {
  if (!html) {
    return null
  }

  return html
    .replace(/\r?\n/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&[a-z]+;|&#\d+;/gi, (entity) => htmlEntities[entity] ?? entity)
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
