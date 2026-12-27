// 前端的啟動點：載入 Bootstrap、路由與根元件，再把網站放進 index.html 的 #app。

import { createApp } from 'vue'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './main.css'
import App from './App.vue'
import { router } from './router/index.js'

createApp(App).use(router).mount('#app')
