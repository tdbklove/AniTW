// CSV 批次修改：產生報表、檢查上傳的檔案、比對差異與批次寫入。由 adminRoutes.js 使用。
// 規則寫在 CLAUDE.md 4.3.3 節：空白代表不修改、[清空] 才會清掉資料、CSV 不能刪除資料。

import { parse } from 'csv-parse/sync'
import { stringify } from 'csv-stringify/sync'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { db } from '../db/database.js'
import { createHttpError } from '../utils/httpError.js'
import { toTaiwanTimeText } from '../utils/timeHelper.js'
import {
  animeFieldParsers,
  getCsvAnime,
  getMaintainedAnime,
  updateAnimeFromCsv,
} from './adminAnimeService.js'
import { chooseTitle, getLocalAnime } from './animeData.js'
import {
  createLink,
  getAdminLink,
  getAdminLinks,
  linkFieldParsers,
  updateLink,
} from './linkService.js'
import { getAllPlatforms } from './platformService.js'
import { findIssues, getAnimeInScope, MAX_POPULAR_PAGE } from './todoService.js'

const MAX_ROWS = 2000
const CLEAR_TEXT = '[清空]'
const backupFolder = fileURLToPath(new URL('../backups/', import.meta.url))

// Excel 會把這些符號開頭的內容當成公式，csv-stringify 匯出時會在前面加上 ' 保護。
const protectedFormulaPattern = /^'(?=[=+\-@\t\r＝＋－＠])/
// Excel 把長數字改成科學記號，例如 1.23E+11，原本的數字已經找不回來。
const scientificPattern = /^\d+(\.\d+)?E\+\d+$/i
const excelErrorPattern = /^#(NAME\?|REF!|VALUE!|N\/A|DIV\/0!|NUM!|NULL!|SPILL!)$/i

// ---------- 儲存格與資料之間的轉換 ----------

/** 整理儲存格文字：移除公式保護符號，並統一換行格式。 */
function cleanCell(text) {
  return text.trim().replace(protectedFormulaPattern, '').replace(/\r\n?/g, '\n').trim()
}

function formatYesNo(value) {
  return value ? '是' : '否'
}

function parseYesNo(text) {
  if (text !== '是' && text !== '否') {
    throw createHttpError(400, '只能填寫「是」或「否」')
  }
  return text === '是'
}

/** 2026-12-31T23:59:00+08:00 → 2026-12-31 23:59 */
function formatTime(expireAt) {
  return expireAt ? expireAt.slice(0, 16).replace('T', ' ') : ''
}

/** 接受 2026-12-31 23:59 與 Excel 常改成的 2026/12/31 23:59，一律視為台灣時間。 */
function parseTime(text) {
  const match = text?.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?$/,
  )
  if (text && !match) {
    throw createHttpError(400, '請填寫日期和時間，例如 2026-12-31 23:59')
  }
  if (!match) {
    return null
  }
  const [year, month, day, hour, minute, second = '00'] = match
    .slice(1)
    .map((part) => part?.padStart(2, '0'))
  return linkFieldParsers.expireAt(`${year}-${month}-${day}T${hour}:${minute}:${second}+08:00`)
}

/** 平台 ID 要另外檢查科學記號，才能告訴站長真正的原因。 */
function parseExternalId(text) {
  if (text && scientificPattern.test(text)) {
    throw createHttpError(400, '被 Excel 改成科學記號，請把欄位改為「文字」格式後重新輸入')
  }
  return linkFieldParsers.externalId(text)
}

function parsePlatform(text) {
  const platform = getAllPlatforms().find((item) => item.name === text)
  if (!platform) {
    throw createHttpError(400, `找不到「${text}」這個平台，請填寫後台平台規則裡的名稱`)
  }
  return platform.name
}

/** 把「甲|乙」拆成別名清單。 */
function parseNewAliases(text) {
  const aliases = text
    .split(/[|｜]/)
    .map((alias) => alias.trim())
    .filter(Boolean)
  if (aliases.some((alias) => alias.length > 200)) {
    throw createHttpError(400, '每個別名最多 200 個字')
  }
  // 後台表單用逗號分開別名，所以別名本身不能有逗號。
  if (aliases.some((alias) => /[,，\n]/.test(alias))) {
    throw createHttpError(400, '別名不能包含逗號或換行，多個別名請用 | 分開')
  }
  return [...new Set(aliases)]
}

// ---------- 兩份報表的欄位 ----------

// 可以填寫的欄位：
//   field     對應的資料欄位
//   parse     檢查儲存格並轉成資料；不合格時丟出錯誤
//   format    把資料轉成儲存格文字，沒有設定時直接使用原本的文字
//   canClear  能不能填 [清空]
const reports = {
  anime: {
    label: '動畫資料',
    readOnlyColumns: ['AniList ID', '版本', '日文原名', '目前標題', '目前別名'],
    editableColumns: [
      { name: '人工繁中標題', field: 'titleZh', parse: animeFieldParsers.titleZh, canClear: true },
      // 只新增不刪除，所以儲存格一律從空白開始。
      { name: '新增別名', field: 'newAliases', parse: parseNewAliases, format: () => '' },
      {
        name: '繁中簡介',
        field: 'synopsisZh',
        parse: animeFieldParsers.synopsisZh,
        canClear: true,
      },
      { name: '確認台灣無正版', field: 'noTwPlatform', parse: parseYesNo, format: formatYesNo },
      { name: '內部備註', field: 'adminNote', parse: animeFieldParsers.adminNote, canClear: true },
    ],
  },
  links: {
    label: '平台連結',
    readOnlyColumns: ['連結編號', '版本', 'AniList ID', '日文原名', '目前標題'],
    editableColumns: [
      { name: '平台名稱', field: 'platformName', parse: parsePlatform },
      { name: '平台 ID', field: 'externalId', parse: parseExternalId, canClear: true },
      { name: '例外網址', field: 'customUrl', parse: linkFieldParsers.customUrl, canClear: true },
      { name: '台灣', field: 'TW', parse: parseYesNo, format: formatYesNo },
      { name: '香港', field: 'HK', parse: parseYesNo, format: formatYesNo },
      { name: '澳門', field: 'MO', parse: parseYesNo, format: formatYesNo },
      { name: '觀看模式', field: 'accessType', parse: linkFieldParsers.accessType, canClear: true },
      {
        name: '下架時間',
        field: 'expireAt',
        parse: parseTime,
        format: formatTime,
        canClear: true,
      },
      { name: '下架備註', field: 'expireNote', parse: linkFieldParsers.expireNote, canClear: true },
      { name: '上架中', field: 'isAvailable', parse: parseYesNo, format: formatYesNo },
      { name: '觀看備註', field: 'note', parse: linkFieldParsers.note, canClear: true },
    ],
  },
}

/** 不能修改的欄位，在標題加上「（勿改）」。 */
function getHeader(readOnlyName) {
  return `${readOnlyName}（勿改）`
}

/** 取得報表的所有欄位標題。 */
function getHeaders(report) {
  return [
    ...report.readOnlyColumns.map(getHeader),
    ...report.editableColumns.map((column) => column.name),
  ]
}

/** 把一筆資料的某個欄位轉成儲存格文字。 */
function formatField(column, record) {
  const value = record?.[column.field]
  if (value === undefined || value === null) {
    return ''
  }
  return column.format ? column.format(value) : value
}

/** 把連結的地區陣列拆成三個欄位，並附上報表需要的資料。 */
function toLinkRecord(link) {
  return {
    ...link,
    TW: link.regions.includes('TW'),
    HK: link.regions.includes('HK'),
    MO: link.regions.includes('MO'),
  }
}

// ---------- 匯出 ----------

/** 依照選擇的範圍，取得要匯出的動畫編號。 */
async function findExportIds({ scope, page: firstPage, pages, issue, ...season }) {
  let anilistIds = []

  if (scope === 'maintained') {
    anilistIds = getMaintainedAnime().map((anime) => anime.anilistId)
  } else {
    const requestedLastPage = firstPage + pages - 1
    const lastPage =
      scope === 'popular' ? Math.min(requestedLastPage, MAX_POPULAR_PAGE) : requestedLastPage
    for (let page = firstPage; page <= lastPage; page += 1) {
      const result = await getAnimeInScope({ scope, page, ...season })
      anilistIds.push(...result.anilistIds)
      if (!result.hasNextPage) {
        break
      }
    }
  }

  // AniList 的排名可能在換頁時變動，用 Set 去除重複的動畫。
  const uniqueIds = [...new Set(anilistIds)]
  if (issue === 'all') {
    return uniqueIds
  }
  return uniqueIds.filter((anilistId) => {
    const issues = findIssues(getLocalAnime(anilistId))
    return issue === 'any' ? issues.length > 0 : issues.includes(issue)
  })
}

/**
 * 產生 CSV 報表。
 * @param {string} type anime 或 links
 * @param {object} options 範圍、年份、季度、頁數與問題篩選
 * @returns {Promise<string>} CSV 文字
 */
export async function exportCsv(type, options) {
  const report = reports[type]
  const rows = []

  for (const anilistId of await findExportIds(options)) {
    const anime = getLocalAnime(anilistId)
    const names = {
      'AniList ID': anilistId,
      日文原名: anime.title_native,
      目前標題: chooseTitle(anime),
    }

    if (type === 'anime') {
      const record = getCsvAnime(anilistId)
      rows.push(
        createRow(report, record, {
          ...names,
          版本: record.rowVersion,
          目前別名: record.aliases.join('|'),
        }),
      )
      continue
    }

    const links = getAdminLinks(anilistId).map(toLinkRecord)
    for (const link of links) {
      rows.push(createRow(report, link, { ...names, 連結編號: link.id, 版本: link.rowVersion }))
    }
    // 還沒有平台連結的動畫也列出一列，填完就會新增一筆。
    if (links.length === 0) {
      rows.push(createRow(report, null, names))
    }
  }

  if (rows.length > MAX_ROWS) {
    throw createHttpError(400, `資料超過 ${MAX_ROWS} 列，請縮小範圍再下載`)
  }

  return stringify([getHeaders(report), ...rows], {
    // Excel 要看到 BOM 才知道是 UTF-8，不會顯示亂碼。
    bom: true,
    escape_formulas: true,
  })
}

/** 依照欄位順序組成一列。 */
function createRow(report, record, readOnlyValues) {
  return [
    ...report.readOnlyColumns.map((name) => readOnlyValues[name] ?? ''),
    ...report.editableColumns.map((column) => formatField(column, record)),
  ]
}

// ---------- 讀取上傳的檔案 ----------

/** 把檔案的位元組轉成文字；不是 UTF-8 就拒絕，避免把亂碼存進資料庫。 */
function decodeFile(fileBuffer) {
  let text
  try {
    // fatal 代表遇到不合格的位元組就報錯，而不是默默換成「�」。
    text = new TextDecoder('utf-8', { fatal: true }).decode(fileBuffer)
  } catch {
    throw createHttpError(
      400,
      '檔案不是 UTF-8 編碼，請在 Excel 另存為「CSV UTF-8（逗號分隔）」再上傳',
    )
  }
  if (text.includes('\uFFFD')) {
    throw createHttpError(400, '檔案裡有已經損壞的文字（�），請重新下載報表填寫')
  }
  return text
}

/**
 * 讀取檔案，並用欄位名稱找出每一格的內容，所以欄位順序可以調換。
 * @returns {{ rowNumber: number, cells: object, hasExtraCells: boolean }[]}
 */
function readRows(type, fileBuffer) {
  const text = decodeFile(fileBuffer)
  let records
  try {
    // Excel 有時會省略結尾的空白欄位，所以允許每列的欄位數量不同。
    records = parse(text, { relax_column_count: true })
  } catch {
    throw createHttpError(400, '無法讀取 CSV，請確認檔案是用逗號分隔，而且引號有成對')
  }

  const headers = (records.shift() ?? []).map((header) => header.trim())
  while (headers.length > 0 && headers.at(-1) === '') {
    headers.pop()
  }
  checkHeaders(type, headers)

  const rows = records
    .map((record, index) => ({
      // 標題是 Excel 的第 1 列，所以資料從第 2 列開始。
      rowNumber: index + 2,
      cells: Object.fromEntries(
        headers.map((header, position) => [header, cleanCell(record[position] ?? '')]),
      ),
      hasExtraCells: record.slice(headers.length).some((cell) => cell.trim() !== ''),
    }))
    // 整列都空白就略過。
    .filter((row) => row.hasExtraCells || Object.values(row.cells).some(Boolean))

  if (rows.length === 0) {
    throw createHttpError(400, '檔案裡沒有資料')
  }
  if (rows.length > MAX_ROWS) {
    throw createHttpError(400, `一次最多 ${MAX_ROWS} 列，請分成多個檔案上傳`)
  }
  return rows
}

/** 檢查欄位名稱：不能缺少、不能重複，也不能有不認識的欄位。 */
function checkHeaders(type, headers) {
  const expectedHeaders = getHeaders(reports[type])
  const missing = expectedHeaders.filter((header) => !headers.includes(header))
  if (missing.length > 0) {
    // 最常見的原因是選錯報表類型，直接告訴站長。
    const otherType = type === 'anime' ? 'links' : 'anime'
    if (getHeaders(reports[otherType]).every((header) => headers.includes(header))) {
      throw createHttpError(400, `這是「${reports[otherType].label}」報表，請改選正確的報表類型`)
    }
    throw createHttpError(400, `缺少欄位：${missing.join('、')}`)
  }

  const unknown = headers.filter((header) => !expectedHeaders.includes(header))
  if (unknown.length > 0) {
    throw createHttpError(400, `有不認識的欄位：${unknown.join('、') || '（空白）'}`)
  }
  if (new Set(headers).size !== headers.length) {
    throw createHttpError(400, '有重複的欄位名稱')
  }
}

// ---------- 逐列檢查與寫入 ----------

/** 建立帶有欄位名稱的錯誤，讓站長知道要改哪一格。 */
function createCellError(column, message) {
  const error = createHttpError(400, message)
  error.column = column
  return error
}

/** 讀取編號欄位，例如 AniList ID；空白時回傳 null。 */
function readNumber(cells, name) {
  const text = cells[getHeader(name)]
  if (text === '') {
    return null
  }
  if (!/^\d{1,9}$/.test(text)) {
    throw createCellError(getHeader(name), '內容不正確，請重新下載報表')
  }
  return Number(text)
}

/** 找出這一列對應的動畫，並確認「勿改」的欄位沒有被動過。 */
function findRowAnime(cells) {
  const anilistId = readNumber(cells, 'AniList ID')
  const anime = anilistId && getLocalAnime(anilistId)
  if (!anime) {
    throw createCellError(getHeader('AniList ID'), '找不到這部動畫')
  }
  // 只排序部分欄位會讓編號和內容對不上，用日文原名確認是同一部。
  if (cells[getHeader('日文原名')] !== cleanCell(anime.title_native ?? '')) {
    throw createCellError(getHeader('日文原名'), '和 AniList ID 對不上，請重新下載報表')
  }
  return anime
}

/** 版本不同，代表下載後有人在後台改過這筆資料。 */
function checkVersion(cells, currentVersion) {
  if (readNumber(cells, '版本') !== currentVersion) {
    throw createCellError(getHeader('版本'), '資料已更新，請重新下載')
  }
}

/**
 * 比對一列的所有可填寫欄位。
 * @param {object} report 報表設定
 * @param {object} cells 這一列的內容
 * @param {object|null} record 目前的資料；新增時是 null
 * @returns {{ values: object, changes: object[], errors: object[] }}
 *   values 是要寫入的資料，changes 是給站長看的「原本 → 改成」
 */
function compareCells(report, cells, record) {
  const values = {}
  const changes = []
  const errors = []

  for (const column of report.editableColumns) {
    const text = cells[column.name]
    const before = formatField(column, record)
    // 空白代表不修改；和目前內容相同也不用處理。
    if (text === '' || (record && text === cleanCell(before))) {
      continue
    }

    try {
      if (excelErrorPattern.test(text)) {
        throw createHttpError(400, `Excel 顯示錯誤（${text}），請重新填寫`)
      }
      if (text === CLEAR_TEXT && !column.canClear) {
        throw createHttpError(400, `這個欄位不能填 ${CLEAR_TEXT}`)
      }

      const value = text === CLEAR_TEXT ? null : column.parse(text)
      const after = column.field === 'newAliases' ? value.join('|') : formatCell(column, value)
      // 轉換後才相同也算沒有修改，例如 2026/12/31 與 2026-12-31。
      if (after !== before) {
        values[column.field] = value
        changes.push({ column: column.name, before, after })
      }
    } catch (error) {
      errors.push(toRowError(error, column.name))
    }
  }

  return { values, changes, errors }
}

function formatCell(column, value) {
  return formatField(column, { [column.field]: value })
}

/** 把錯誤整理成「欄位＋問題」；不是資料檢查的錯誤就繼續往外丟。 */
function toRowError(error, columnName = null) {
  if (!error.isPublic) {
    throw error
  }
  const column = error.column ?? columnName
  // 「平台 ID 只能輸入…」前面已經顯示欄位名稱，不用重複。
  const message =
    column && error.message.startsWith(column)
      ? error.message.slice(column.length).trim()
      : error.message
  return { column, message }
}

/** 處理「動畫資料」報表的一列。 */
function applyAnimeRow(cells) {
  const anime = findRowAnime(cells)
  const record = getCsvAnime(anime.anilist_id)
  checkVersion(cells, record.rowVersion)

  // 已經有的別名不用再新增。
  const comparison = compareCells(reports.anime, cells, record)
  removeExistingAliases(comparison, record.aliases)

  const { values, changes, errors } = comparison
  if (errors.length === 0 && changes.length > 0) {
    updateAnimeFromCsv(anime.anilist_id, values)
  }
  return { anime, changes, errors, action: 'update' }
}

/** 從比對結果移除已經存在的別名。 */
function removeExistingAliases(comparison, existingAliases) {
  const { values, changes } = comparison
  if (!values.newAliases) {
    return
  }

  values.newAliases = values.newAliases.filter((alias) => !existingAliases.includes(alias))
  const change = changes.find((item) => item.column === '新增別名')
  change.after = values.newAliases.join('|')
  if (values.newAliases.length === 0) {
    changes.splice(changes.indexOf(change), 1)
  }
}

/** 處理「平台連結」報表的一列：有連結編號就修改，沒有就新增。 */
function applyLinkRow(cells) {
  const anime = findRowAnime(cells)
  const linkId = readNumber(cells, '連結編號')
  let record = null

  if (linkId !== null) {
    const link = getAdminLink(linkId)
    if (!link || link.anilistId !== anime.anilist_id) {
      throw createCellError(getHeader('連結編號'), '找不到這筆連結，請重新下載報表')
    }
    checkVersion(cells, link.rowVersion)
    record = toLinkRecord(link)
  }

  const { values, changes, errors } = compareCells(reports.links, cells, record)
  if (!record && cells['平台名稱'] === '' && (changes.length > 0 || errors.length > 0)) {
    errors.push({ column: '平台名稱', message: '新增連結時必須填寫' })
  }

  if (errors.length === 0 && changes.length > 0) {
    const body = toLinkBody(values, record)
    if (record) {
      updateLink(linkId, body)
    } else {
      createLink(anime.anilist_id, body)
    }
  }
  return {
    anime,
    changes,
    errors,
    action: record ? 'update' : 'create',
    platformName: values.platformName ?? record?.platformName ?? null,
  }
}

/** 把 CSV 的欄位轉成 linkService 使用的格式。 */
function toLinkBody(values, record) {
  const { platformName, TW, HK, MO, ...body } = values
  // 沒有填寫的地區維持原本設定；新增時視為待確認。
  const regions = Object.entries({ TW, HK, MO })
    .filter(([code, value]) => value ?? record?.[code] ?? false)
    .map(([code]) => code)

  if (platformName) {
    body.platformId = getAllPlatforms().find((platform) => platform.name === platformName).id
  }
  // 新增的連結沒有特別填寫時，預設為上架中。
  return record ? { ...body, regions } : { isAvailable: true, ...body, regions }
}

/** 逐列檢查並寫入，回傳錯誤與差異。必須在 transaction 裡執行。 */
function applyRows(type, rows) {
  const applyRow = type === 'anime' ? applyAnimeRow : applyLinkRow
  const idHeader = getHeader(reports[type].readOnlyColumns[0])
  const usedIds = new Map()
  const result = {
    errors: [],
    items: [],
    summary: { create: 0, update: 0, unchanged: 0 },
  }

  for (const { rowNumber, cells, hasExtraCells } of rows) {
    try {
      if (hasExtraCells) {
        throw createHttpError(400, '內容比標題多出幾格，請檢查是否有欄位移位')
      }

      // 同一筆資料出現兩次時，不知道要以哪一列為準，所以拒絕。
      const id = cells[idHeader]
      if (id && usedIds.has(id)) {
        throw createCellError(idHeader, `和第 ${usedIds.get(id)} 列重複`)
      }
      usedIds.set(id, rowNumber)

      const { anime, changes, errors, action, platformName } = applyRow(cells)
      if (errors.length > 0) {
        result.errors.push(...errors.map((error) => ({ rowNumber, ...error })))
      } else if (changes.length === 0) {
        result.summary.unchanged += 1
      } else {
        result.summary[action] += 1
        result.items.push({
          rowNumber,
          action,
          anilistId: anime.anilist_id,
          title: chooseTitle(anime),
          platformName,
          changes,
        })
      }
    } catch (error) {
      result.errors.push({ rowNumber, ...toRowError(error) })
    }
  }
  return result
}

/**
 * 在同一個 transaction 裡處理整份檔案。
 * 預覽時也真的執行一次再全部復原，所以預覽和套用的檢查結果一定相同。
 * @param {boolean} shouldSave 是否要保留結果；有任何錯誤時，一律全部復原
 */
function runImport(type, rows, shouldSave) {
  const rollback = new Error('復原')
  let result

  try {
    db.transaction(() => {
      result = applyRows(type, rows)
      if (!shouldSave || result.errors.length > 0) {
        // 在 transaction 裡丟出錯誤，資料庫就會取消這次的所有修改。
        throw rollback
      }
    })()
  } catch (error) {
    if (error !== rollback) {
      throw error
    }
  }
  return result
}

/** 有錯誤時拒絕寫入。 */
function assertNoErrors(result) {
  if (result.errors.length > 0) {
    throw createHttpError(400, `檔案有 ${result.errors.length} 個問題，沒有寫入任何資料`)
  }
}

/** 檢查檔案並回傳差異，不會改變資料庫。 */
export function previewCsv(type, fileBuffer) {
  return runImport(type, readRows(type, fileBuffer), false)
}

/** 重新檢查檔案、備份資料庫，最後一次套用所有修改。 */
export async function applyCsv(type, fileBuffer) {
  const rows = readRows(type, fileBuffer)
  const checked = runImport(type, rows, false)
  assertNoErrors(checked)
  if (checked.items.length === 0) {
    throw createHttpError(400, '檔案和目前資料相同，沒有需要更新的內容')
  }

  mkdirSync(backupFolder, { recursive: true })
  // Windows 檔名不能有冒號，所以改成 -。
  const time = toTaiwanTimeText(new Date()).slice(0, 19).replaceAll(':', '-')
  const backupName = `anitw-${time}.db`
  await db.backup(`${backupFolder}${backupName}`)

  // 備份需要一點時間，期間資料可能改變，所以寫入時會再檢查一次。
  const result = runImport(type, rows, true)
  assertNoErrors(result)
  return { summary: result.summary, backupName }
}
