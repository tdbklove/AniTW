// Vite 的設定檔：啟用檔案路由，並把前端的 /api 請求轉給後端。

import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import VueRouter from 'vue-router/vite'

export default defineConfig(({ mode }) => {
  // 讀取專案根目錄的 .env，讓前後端使用同一個 BACKEND_PORT 設定。
  // 這些值只在這個設定檔使用，不會放進瀏覽器看得到的程式。
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))
  const env = loadEnv(mode, projectRoot, '')
  const backendPort = env.BACKEND_PORT || 3000

  return {
    plugins: [
      // VueRouter 必須放在 vue() 前面；dts: false 代表不產生 TypeScript 檔案，
      // caseSensitive: false 代表網址不分大小寫。
      VueRouter({ dts: false, caseSensitive: false }),
      vue(),
    ],
    server: {
      port: 5173,
      proxy: {
        // 瀏覽器只需要連到前端，Vite 會幫忙轉送，因此不會遇到跨網域（CORS）問題。
        '/api': `http://127.0.0.1:${backendPort}`,
      },
    },
  }
})
