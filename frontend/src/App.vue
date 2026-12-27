<script setup>
// 根元件：前台頁面顯示導覽列與頁尾；後台頁面使用 pages/admin.vue 自己的外框。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Navbar from './components/Navbar.vue'
import Footer from './components/Footer.vue'

const route = useRoute()

// 只比對 /admin、/admin-login 與 /admin/ 開頭，避免誤判 /administrator 之類的網址。
const isAdminPage = computed(() => /^\/admin(-login)?(\/|$)/i.test(route.path))
</script>

<template>
  <RouterView v-if="isAdminPage" />

  <!-- min-vh-100 與 flex-grow-1 讓內容很少時，頁尾仍會在畫面最下方 -->
  <div v-else class="d-flex flex-column min-vh-100">
    <Navbar />
    <main class="container flex-grow-1 py-4">
      <RouterView />
    </main>
    <Footer />
  </div>
</template>
