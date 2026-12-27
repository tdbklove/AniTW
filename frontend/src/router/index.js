// 建立網站路由。每個網址由 src/pages/ 裡的檔名自動產生，不需要在這裡手寫。
// 這裡也負責後台登入守衛：沒登入就不能打開後台頁面。

import { createRouter, createWebHistory } from 'vue-router'
import { routes, handleHotUpdate } from 'vue-router/auto-routes'
import { getAdminToken } from '../services/adminSession.js'

export const router = createRouter({
  history: createWebHistory(),
  routes,
  // 換頁時回到頂端；按瀏覽器「上一頁」時則回到原本的捲動位置。
  scrollBehavior(to, from, savedPosition) {
    // Bootstrap 預設用動畫慢慢捲動；換頁時要直接到定位，長清單才不會從頂端一路滑下去。
    return { ...(savedPosition ?? { top: 0 }), behavior: 'instant' }
  },
})

// 登入守衛：每次換頁前執行。這只是方便使用，真正保護資料的是後端的 requireAdmin。
router.beforeEach((to) => {
  // 轉成小寫再比對，因為網址不分大小寫。
  const path = to.path.toLowerCase()
  const isAdminPage = path === '/admin' || path.startsWith('/admin/')

  if (isAdminPage && !getAdminToken()) {
    // 記下原本要去的頁面，登入後可以直接回去。
    return { path: '/admin-login', query: { redirect: to.fullPath } }
  }
})

// 開發時新增或刪除頁面檔案，路由會自動更新，不用重新整理。
if (import.meta.hot) {
  handleHotUpdate(router)
}
