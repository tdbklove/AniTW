<script setup>
// 前台導覽列，由 App.vue 使用。992px 以下會收成漢堡選單。
// 搜尋框會在 Phase 3 加入。
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const isMenuOpen = ref(false)

const navigationItems = [
  { to: '/', label: '首頁' },
  { to: '/archive', label: '歷年總覽' },
  { to: '/ranking', label: '排行榜' },
  { to: '/expiring', label: '下架倒數' },
  { to: '/watchlist', label: '想看清單' }
]

// 手機點選連結換頁後，自動收起選單，避免擋住內容。
watch(
  () => route.fullPath,
  () => {
    isMenuOpen.value = false
  }
)
</script>

<template>
  <nav class="navbar navbar-expand-lg bg-dark" data-bs-theme="dark" aria-label="主要導覽">
    <div class="container">
      <RouterLink class="navbar-brand fw-bold" to="/">
        <i class="bi bi-play-fill text-warning" aria-hidden="true"></i> AniTW
      </RouterLink>

      <button
        class="navbar-toggler"
        type="button"
        aria-controls="main-menu"
        :aria-expanded="isMenuOpen"
        aria-label="開關選單"
        @click="isMenuOpen = !isMenuOpen"
      >
        <span class="navbar-toggler-icon"></span>
      </button>

      <!-- Bootstrap 用 show 決定手機選單是否展開，電腦版則一律顯示 -->
      <div id="main-menu" class="collapse navbar-collapse" :class="{ show: isMenuOpen }">
        <ul class="navbar-nav ms-auto">
          <li v-for="item in navigationItems" :key="item.to" class="nav-item">
            <RouterLink class="nav-link py-2" exact-active-class="active" :to="item.to">
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </div>
    </div>
  </nav>
</template>
