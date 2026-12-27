// 這個檔案負責寫入預設的正版平台清單，由 server.js 在每次啟動時呼叫。
// 使用 INSERT OR IGNORE：平台已存在就略過，所以重複啟動不會產生重複資料，
// 也不會蓋掉站長之後在後台修改過的內容。

/**
 * 產生「用 Google 只搜尋某個網站」的網址範本。
 * 有些平台沒有公開可用的搜尋網址，就用這個方式代替。
 * @param {string} domain 平台網域，例如 www.litv.tv
 * @returns {string} 含有 {keyword} 的網址範本
 */
function googleSiteSearch(domain) {
  return `https://www.google.com/search?q=site:${domain}+{keyword}`
}

// regions 是「後台新增連結時預先勾選的地區」，不代表每部作品都能在該地區觀看。
// noticeUrl 留空代表還沒確認官方公告頁，之後由站長在後台補上。
const defaultPlatforms = [
  {
    name: '巴哈姆特動畫瘋',
    shortCode: 'bahamut',
    color: 'info',
    regions: ['TW'],
    watchUrlTemplate: 'https://acg.gamer.com.tw/acgDetail.php?s={id}',
    idHint: '巴哈作品頁網址 acgDetail.php?s= 後面的數字，不是影片網址的 sn。',
    searchUrlTemplate: 'https://ani.gamer.com.tw/search.php?keyword={keyword}',
    noticeNote: '動畫瘋官方 FB 粉專／站內公告／巴哈社群到期整理文',
  },
  {
    name: 'bilibili（嗶哩嗶哩）',
    shortCode: 'bilibili',
    color: 'primary',
    regions: ['TW', 'HK', 'MO'],
    watchUrlTemplate: 'https://www.bilibili.com/bangumi/media/md{id}/',
    idHint: '番劇介紹頁網址 media/md 後面的數字，只填數字。僅收錄標註「僅限港澳台」的正版番劇。',
    searchUrlTemplate: 'https://search.bilibili.com/bangumi?keyword={keyword}',
    noticeNote: '番劇頁提示',
  },
  {
    name: '木棉花 Muse TW（YT）',
    shortCode: 'muse_tw',
    color: 'danger',
    regions: ['TW'],
    watchUrlTemplate: 'https://www.youtube.com/playlist?list={id}',
    idHint: 'YouTube 播放清單網址 list= 後面的文字。',
    searchUrlTemplate: 'https://www.youtube.com/@MuseTW/search?query={keyword}',
    noticeNote: '木棉花官方 FB／YouTube 頻道社群貼文',
  },
  {
    name: '木棉花 Muse HK（YT）',
    shortCode: 'muse_hk',
    color: 'danger',
    regions: ['HK', 'MO'],
    watchUrlTemplate: 'https://www.youtube.com/playlist?list={id}',
    idHint: 'YouTube 播放清單網址 list= 後面的文字。',
    searchUrlTemplate: 'https://www.youtube.com/@MuseHK/search?query={keyword}',
    noticeNote: '木棉花香港官方社群／YouTube 頻道貼文',
  },
  {
    name: '羚邦 Ani-One 中文（YT）',
    shortCode: 'ani_one',
    color: 'danger',
    regions: ['TW', 'HK', 'MO'],
    watchUrlTemplate: 'https://www.youtube.com/playlist?list={id}',
    idHint: 'YouTube 播放清單網址 list= 後面的文字。',
    searchUrlTemplate: 'https://www.youtube.com/@AniOneAnime/search?query={keyword}',
    noticeNote: 'Ani-One 官方 FB／YouTube 頻道社群貼文',
  },
  {
    name: 'Netflix',
    shortCode: 'netflix',
    color: 'dark',
    regions: ['TW', 'HK', 'MO'],
    watchUrlTemplate: 'https://www.netflix.com/title/{id}',
    idHint: '作品頁網址 title/ 後面的數字。',
    searchUrlTemplate: 'https://www.netflix.com/search?q={keyword}',
    noticeUrl: 'https://help.netflix.com/zh-tw/node/41298',
    noticeNote: '無統一總清單頁，僅在作品頁與播放頂端顯示',
  },
  {
    name: 'Disney+',
    shortCode: 'disneyplus',
    color: 'primary',
    regions: ['TW', 'HK', 'MO'],
    watchUrlTemplate: 'https://www.disneyplus.com/browse/entity-{id}',
    idHint: '作品頁網址 entity- 後面的整串文字（含連字號）。',
    searchUrlTemplate: googleSiteSearch('www.disneyplus.com'),
    noticeNote: '官方社群公告與月度片單新聞',
  },
  {
    name: 'Crunchyroll',
    shortCode: 'crunchyroll',
    color: 'warning',
    regions: [],
    watchUrlTemplate: 'https://www.crunchyroll.com/series/{id}',
    idHint: '作品頁網址 series/ 後面的英數字。',
    searchUrlTemplate: 'https://www.crunchyroll.com/search?q={keyword}',
    noticeNote: '官方 News／公告頁',
  },
  {
    name: 'MyVideo',
    shortCode: 'myvideo',
    color: 'warning',
    regions: ['TW'],
    watchUrlTemplate: 'https://www.myvideo.net.tw/details/3/{id}',
    idHint: '作品頁網址 details/3/ 後面的數字。',
    searchUrlTemplate: 'https://www.myvideo.net.tw/search/?q={keyword}',
    noticeNote: '站內最新消息／影片頁標示下架日期',
  },
  {
    name: 'friDay影音',
    shortCode: 'friday',
    color: 'danger',
    regions: ['TW'],
    watchUrlTemplate: 'https://video.friday.tw/anime/detail/{id}',
    idHint: '作品頁網址 detail/ 後面的數字。',
    searchUrlTemplate: 'https://video.friday.tw/search/{keyword}',
    noticeNote: '站內公告／官方 FB 粉專',
  },
  {
    name: 'Hami Video',
    shortCode: 'hami',
    color: 'success',
    regions: ['TW'],
    watchUrlTemplate: 'https://hamivideo.hinet.net/product/{id}.do',
    idHint: '作品頁網址 product/ 與 .do 中間的數字。',
    searchUrlTemplate: 'https://hamivideo.hinet.net/search.do?keyword={keyword}',
    noticeNote: '站內公告／影片頁到期標示',
  },
  {
    name: 'LINE TV',
    shortCode: 'linetv',
    color: 'success',
    regions: ['TW'],
    watchUrlTemplate: 'https://www.linetv.tw/drama/{id}',
    idHint: '作品頁網址 drama/ 後面的數字。',
    searchUrlTemplate: googleSiteSearch('www.linetv.tw'),
    noticeNote: '站內公告／官方粉專',
  },
  {
    name: 'CATCHPLAY+',
    shortCode: 'catchplay',
    color: 'dark',
    regions: ['TW'],
    watchUrlTemplate: 'https://www.catchplay.com/tw/video/{id}',
    idHint: '作品頁網址 video/ 後面的整串文字。',
    searchUrlTemplate: googleSiteSearch('www.catchplay.com/tw'),
    noticeNote: '站內片單／即將下架專區',
  },
  {
    name: '愛奇藝 iQIYI 國際版',
    shortCode: 'iqiyi',
    color: 'success',
    regions: ['TW', 'HK', 'MO'],
    watchUrlTemplate: 'https://www.iq.com/album/{id}',
    idHint: '作品頁網址 album/ 後面的文字。',
    searchUrlTemplate: 'https://www.iq.com/search?query={keyword}',
    noticeNote: '站內公告／官方社群',
  },
  {
    name: 'LiTV',
    shortCode: 'litv',
    color: 'secondary',
    regions: ['TW'],
    watchUrlTemplate: 'https://www.litv.tv/anime/watch/{id}',
    idHint: '作品頁網址 watch/ 後面的文字。',
    searchUrlTemplate: googleSiteSearch('www.litv.tv'),
    noticeNote: '站內公告／官方粉專',
  },
]

/**
 * 把預設平台寫入資料庫。
 * @param {import('better-sqlite3').Database} db 資料庫連線
 * @returns {number} 這次實際新增的平台數量（已存在的不計入）
 */
export function seedPlatforms(db) {
  // @name 這種寫法是「參數化查詢」：值會與 SQL 分開傳送，不會被當成指令執行。
  const insertPlatform = db.prepare(`
    INSERT OR IGNORE INTO platforms (
      name, short_code, color,
      default_region_tw, default_region_hk, default_region_mo,
      watch_url_template, id_hint, search_url_template,
      notice_url, notice_note, sort_order
    ) VALUES (
      @name, @shortCode, @color,
      @regionTw, @regionHk, @regionMo,
      @watchUrlTemplate, @idHint, @searchUrlTemplate,
      @noticeUrl, @noticeNote, @sortOrder
    )
  `)

  // transaction 代表「全部成功，或全部不改」，不會只寫入一半。
  const insertAllPlatforms = db.transaction(() => {
    let addedCount = 0

    defaultPlatforms.forEach((platform, index) => {
      const result = insertPlatform.run({
        name: platform.name,
        shortCode: platform.shortCode,
        color: platform.color,
        // SQLite 沒有布林值，所以用 1 代表是、0 代表否。
        regionTw: platform.regions.includes('TW') ? 1 : 0,
        regionHk: platform.regions.includes('HK') ? 1 : 0,
        regionMo: platform.regions.includes('MO') ? 1 : 0,
        watchUrlTemplate: platform.watchUrlTemplate,
        idHint: platform.idHint,
        searchUrlTemplate: platform.searchUrlTemplate,
        noticeUrl: platform.noticeUrl ?? null,
        noticeNote: platform.noticeNote,
        // 用 10、20、30 編號，之後想在中間插入平台時比較方便。
        sortOrder: (index + 1) * 10,
      })
      addedCount += result.changes
    })

    return addedCount
  })

  return insertAllPlatforms()
}
