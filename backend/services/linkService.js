// 後台的平台連結：讀取、新增、修改與刪除，下架倒數也存在連結裡。由 adminRoutes.js 使用。

import { db } from '../db/database.js'
import { createHttpError } from '../utils/httpError.js'
import { toTaiwanTimeText } from '../utils/timeHelper.js'
import {
  isValidExternalId,
  parseBoolean,
  parseExpireAt,
  parseRegions,
  parseText,
  parseUrl,
} from '../utils/validators.js'
import { chooseTitle, getLocalAnime, getRegions } from './animeData.js'

const accessTypes = ['免費', '免費含廣告', '會員搶先', '訂閱', '單集購買']

// 每個欄位的檢查規則，後台表單與 CSV 批次修改共用。
export const linkFieldParsers = {
  externalId(value) {
    const externalId = parseText(value, { label: '平台 ID', max: 64 })
    if (externalId && !isValidExternalId(externalId)) {
      throw createHttpError(400, '平台 ID 只能輸入英文、數字、- 和 _')
    }
    return externalId
  },
  customUrl: (value) => parseUrl(value, '例外網址'),
  accessType(value) {
    const accessType = parseText(value, { label: '觀看模式', max: 20 })
    if (accessType && !accessTypes.includes(accessType)) {
      throw createHttpError(400, `觀看模式只能填寫：${accessTypes.join('、')}`)
    }
    return accessType
  },
  note: (value) => parseText(value, { label: '觀看備註', max: 200 }),
  expireAt: parseExpireAt,
  expireNote: (value) => parseText(value, { label: '下架備註', max: 200 }),
}

const linkQuery = `
  SELECT links.*, platforms.name AS platform_name
  FROM anime_streaming_links AS links
  JOIN platforms ON platforms.id = links.platform_id
`
const findLink = db.prepare(`${linkQuery} WHERE links.id = ?`)
const findAnimeLinks = db.prepare(
  `${linkQuery} WHERE links.anilist_id = ? ORDER BY platforms.sort_order, links.id`,
)
// 上架中的排前面，再依到期時間由近到遠排序。
const findLinksWithExpiry = db.prepare(
  `${linkQuery} WHERE links.expire_at IS NOT NULL ORDER BY links.is_available DESC, links.expire_at`,
)
const findPlatform = db.prepare('SELECT 1 FROM platforms WHERE id = ?')

// 站長編輯過的連結一律標記為 manual，之後重新匯入就不會蓋掉。
const insertLink = db.prepare(`
  INSERT INTO anime_streaming_links (
    anilist_id, platform_id, external_id, custom_url, region_tw, region_hk, region_mo,
    access_type, note, expire_at, expire_note, is_available, verified_at, source
  ) VALUES (
    @anilistId, @platformId, @externalId, @customUrl, @regionTw, @regionHk, @regionMo,
    @accessType, @note, @expireAt, @expireNote, @isAvailable, @verifiedAt, 'manual'
  )
`)
const updateLinkRow = db.prepare(`
  UPDATE anime_streaming_links SET
    platform_id = @platformId, external_id = @externalId, custom_url = @customUrl,
    region_tw = @regionTw, region_hk = @regionHk, region_mo = @regionMo,
    access_type = @accessType, note = @note,
    expire_at = @expireAt, expire_note = @expireNote,
    is_available = @isAvailable, verified_at = @verifiedAt,
    source = 'manual', row_version = row_version + 1
  WHERE id = @id
`)
const deleteLinkRow = db.prepare('DELETE FROM anime_streaming_links WHERE id = ?')

/** 把資料庫的一列轉成後台使用的格式。 */
function formatAdminLink(link) {
  return {
    id: link.id,
    anilistId: link.anilist_id,
    platformId: link.platform_id,
    platformName: link.platform_name,
    externalId: link.external_id,
    customUrl: link.custom_url,
    regions: getRegions(link),
    accessType: link.access_type,
    note: link.note,
    expireAt: link.expire_at,
    expireNote: link.expire_note,
    isAvailable: link.is_available === 1,
    source: link.source,
    verifiedAt: link.verified_at,
    rowVersion: link.row_version,
  }
}

/** 用連結編號取得一筆連結，不存在時回傳 null。 */
export function getAdminLink(linkId) {
  const link = findLink.get(linkId)
  return link ? formatAdminLink(link) : null
}

/** 取得一部動畫的所有連結，包含已下架的。 */
export function getAdminLinks(anilistId) {
  return findAnimeLinks.all(anilistId).map(formatAdminLink)
}

/** 取得所有設定過下架時間的連結，並附上動畫標題與封面。 */
export function getLinksWithExpiry() {
  return findLinksWithExpiry.all().map((link) => {
    const anime = getLocalAnime(link.anilist_id)
    return {
      ...formatAdminLink(link),
      title: chooseTitle(anime),
      titleNative: anime.title_native,
      coverImage: anime.cover_image,
      format: anime.format,
      seasonYear: anime.season_year,
    }
  })
}

/** 檢查表單內容，並轉成資料庫欄位。 */
function validateLink(link) {
  if (!Number.isSafeInteger(link.platformId) || !findPlatform.get(link.platformId)) {
    throw createHttpError(400, '請選擇平台')
  }

  const regions = parseRegions(link.regions)
  return {
    platformId: link.platformId,
    externalId: linkFieldParsers.externalId(link.externalId),
    customUrl: linkFieldParsers.customUrl(link.customUrl),
    regionTw: Number(regions.includes('TW')),
    regionHk: Number(regions.includes('HK')),
    regionMo: Number(regions.includes('MO')),
    accessType: linkFieldParsers.accessType(link.accessType),
    note: linkFieldParsers.note(link.note),
    expireAt: linkFieldParsers.expireAt(link.expireAt),
    expireNote: linkFieldParsers.expireNote(link.expireNote),
    isAvailable: Number(parseBoolean(link.isAvailable, '上架中')),
    // 站長儲存就代表剛確認過，記下台灣時間的今天。
    verifiedAt: toTaiwanTimeText(new Date()).slice(0, 10),
  }
}

/** 執行寫入；連結重複時，改成容易理解的訊息。 */
function runWrite(statement, values) {
  try {
    return statement.run(values)
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw createHttpError(409, '這部動畫在這個平台已經有相同的連結')
    }
    throw error
  }
}

/** 新增一筆連結。 */
export function createLink(anilistId, body) {
  if (!getLocalAnime(anilistId)) {
    throw createHttpError(404, '找不到這部動畫')
  }
  const { lastInsertRowid } = runWrite(insertLink, { ...validateLink(body), anilistId })
  return formatAdminLink(findLink.get(lastInsertRowid))
}

/** 修改連結。只送部分欄位也可以，沒送的欄位維持原本內容。 */
export function updateLink(linkId, body) {
  const currentLink = findLink.get(linkId)
  if (!currentLink) {
    throw createHttpError(404, '找不到這筆連結')
  }

  const values = validateLink({ ...formatAdminLink(currentLink), ...body })
  runWrite(updateLinkRow, { ...values, id: linkId })
  return formatAdminLink(findLink.get(linkId))
}

/** 刪除站長自己新增的連結。 */
export function deleteLink(linkId) {
  const link = findLink.get(linkId)
  if (!link) {
    throw createHttpError(404, '找不到這筆連結')
  }
  // 自動匯入的連結刪掉後，下次匯入又會出現，所以要改成「已下架」。
  if (link.source === 'bangumi-data') {
    throw createHttpError(400, '自動匯入的連結不能刪除，請改成已下架')
  }
  deleteLinkRow.run(linkId)
}
