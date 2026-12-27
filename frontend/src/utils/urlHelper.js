// 前端的網址拼接工具，後台用來即時預覽。
// 直接使用後端的同一份程式，預覽結果才會和前台真正的連結一致，也不用維護兩份規則。

export { buildWatchUrl, extractExternalId } from '../../../backend/utils/urlBuilder.js'
