// 前端的啟動點：載入 Bootstrap、路由與根元件，再把網站放進 index.html 的 #app。

import { createApp } from 'vue'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
// 三種字體：黑體（標題與內文）、圓體（數字）、宋體（首頁的季節大字）。
// 字型檔分成很多小份，瀏覽器只會下載畫面用到的字。
import '@fontsource-variable/noto-sans-tc'
import '@fontsource-variable/chiron-goround-tc'
import '@fontsource-variable/noto-serif-tc'
import './main.css'
import App from './App.vue'
import { router } from './router/index.js'

createApp(App).use(router).mount('#app')
