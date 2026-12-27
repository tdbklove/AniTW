// ESLint 的設定：檢查程式碼有沒有常見的錯誤，並用 Prettier 統一排版
// 執行方式：npm run lint（只檢查）、npm run lint:fix（自動修正）

import js from '@eslint/js'
import globals from 'globals'
import { defineConfig, globalIgnores } from 'eslint/config'
import pluginVue from 'eslint-plugin-vue'
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended'

export default defineConfig([
  globalIgnores(['**/dist/']), // 建置產生的檔案不用檢查

  {
    files: ['**/*.{js,mjs,cjs,vue}'],
    plugins: { js },
    extends: ['js/recommended'], // 使用 ESLint 建議的規則
  },

  // 後端與設定檔在 Node.js 執行，認得 process 等變數
  {
    files: ['*.js', 'backend/**/*.js', 'frontend/*.js'],
    languageOptions: { globals: globals.node },
  },

  // 前端在瀏覽器執行，認得 window、document 等變數
  {
    files: ['frontend/src/**/*.{js,vue}'],
    languageOptions: { globals: globals.browser },
  },

  // Vue 官方建議的規則
  {
    files: ['**/*.vue'],
    extends: [pluginVue.configs['flat/recommended']],
    rules: {
      // 檔案路由用檔名決定網址（例如 ranking.vue），所以允許元件名稱只有一個單字
      'vue/multi-word-component-names': 'off',
    },
  },

  // 一定要放在最後：它會關掉上面所有跟 Prettier 衝突的排版規則，
  // 讓 ESLint 只負責找錯誤、Prettier 只負責排版；排版不符合 Prettier 時也算錯誤
  eslintPluginPrettierRecommended,
])
