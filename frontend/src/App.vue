<script setup>
// 根元件：前台頁面顯示導覽列與頁尾；後台頁面使用 pages/admin.vue 自己的外框。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Navbar from './components/Navbar.vue'
import Footer from './components/Footer.vue'
import { getCurrentSeason } from './utils/seasonHelper.js'

const route = useRoute()
// 整個前台預設使用本季的顏色，換季時會自動改變。
const { season } = getCurrentSeason()

// 只比對 /admin、/admin-login 與 /admin/ 開頭，避免誤判 /administrator 之類的網址。
const isAdminPage = computed(() => /^\/admin(-login)?(\/|$)/i.test(route.path))
</script>

<template>
  <RouterView v-if="isAdminPage" />

  <!-- min-vh-100 與 flex-grow-1 讓內容很少時，頁尾仍會在畫面最下方 -->
  <div v-else class="site d-flex flex-column min-vh-100" data-bs-theme="dark" :data-season="season">
    <Navbar />
    <main class="container flex-grow-1 py-4">
      <RouterView />
    </main>
    <Footer />
  </div>
</template>

<style scoped>
/* 有些圖片會延伸到畫面邊緣，這裡裁掉超出的部分，避免整頁出現左右捲軸。 */
.site {
  overflow-x: clip;
}
</style>
