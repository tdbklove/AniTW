<script setup>
// 前台導覽列與搜尋框，由 App.vue 使用。992px 以下會收成漢堡選單。
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const isMenuOpen = ref(false)
const searchKeyword = ref('')

const navigationItems = [
  { to: '/', label: '首頁' },
  { to: '/schedule', label: '節目表' },
  { to: '/archive', label: '歷年總覽' },
  { to: '/ranking', label: '排行榜' },
  { to: '/expiring', label: '下架倒數' },
  { to: '/watchlist', label: '想看清單' },
]

watch(
  () => route.fullPath,
  () => {
    // 換頁後自動收起手機選單，避免擋住內容。
    isMenuOpen.value = false
    // 在搜尋頁時，讓搜尋框顯示目前的關鍵字。
    searchKeyword.value =
      route.path === '/search' && typeof route.query.q === 'string' ? route.query.q : ''
  },
  { immediate: true },
)

/** 送出搜尋，前往 /search?q=關鍵字。 */
function submitSearch() {
  const keyword = searchKeyword.value.trim()
  if (keyword) {
    router.push({ path: '/search', query: { q: keyword } })
  }
}
</script>

<template>
  <nav class="navbar navbar-expand-lg site-navbar" aria-label="主要導覽">
    <div class="container">
      <RouterLink class="navbar-brand" to="/">
        <i class="bi bi-play-fill" aria-hidden="true"></i> AniTW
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
        <ul class="navbar-nav me-auto">
          <li v-for="item in navigationItems" :key="item.to" class="nav-item">
            <RouterLink class="nav-link py-2" exact-active-class="active" :to="item.to">
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>

        <form class="d-flex gap-2 py-2 py-lg-0" role="search" @submit.prevent="submitSearch">
          <input
            v-model="searchKeyword"
            class="form-control"
            type="search"
            maxlength="50"
            placeholder="搜尋動畫名稱"
            aria-label="搜尋動畫名稱"
          />
          <button class="btn btn-primary flex-shrink-0" type="submit">搜尋</button>
        </form>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.site-navbar {
  --bs-navbar-color: rgb(255 255 255 / 80%);
  background: var(--site-bg);
}

.navbar-brand {
  font-size: 1.5rem;
  font-weight: 900;
}

.navbar-brand i {
  color: var(--season-color);
}

/* 目前所在的頁面，用季節色標示。 */
.nav-link.active {
  color: var(--season-color);
  font-weight: 700;
}

.form-control {
  border-color: transparent;
  border-radius: 50rem;
  background: rgb(255 255 255 / 14%);
}
</style>
