// 建立網站路由。每個網址由 src/pages/ 裡的檔名自動產生，不需要在這裡手寫。
// 後台登入守衛會在 Phase 4 加在這個檔案。

import { createRouter, createWebHistory } from 'vue-router'
import { routes, handleHotUpdate } from 'vue-router/auto-routes'

export const router = createRouter({
  history: createWebHistory(),
  routes,
  // 換頁時回到頂端；按瀏覽器「上一頁」時則回到原本的捲動位置。
  scrollBehavior(to, from, savedPosition) {
    return savedPosition || { top: 0 }
  },
})

// 開發時新增或刪除頁面檔案，路由會自動更新，不用重新整理。
if (import.meta.hot) {
  handleHotUpdate(router)
}
