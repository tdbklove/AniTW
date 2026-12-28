<script setup>
// 後台共用外框：左側選單加上右側內容，/admin 底下的頁面都會顯示在 RouterView。
// 992px 以下改成從左側滑出的選單。外觀使用 Bootstrap Offcanvas 的 class，
// 開關則由 Vue 的 isMenuOpen 控制，不使用 Bootstrap 的 JavaScript，避免兩邊同時改畫面。
import { nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePageTitle } from '../composables/usePageTitle.js'
import { clearAdminSession } from '../services/adminSession.js'
import { getCurrentSeason } from '../utils/seasonHelper.js'

usePageTitle('後台')

const route = useRoute()
const router = useRouter()
const isMenuOpen = ref(false)
// 後台選單的重點色跟前台一樣，使用本季的顏色。
const { season } = getCurrentSeason()
const openButton = ref(null)
const closeButton = ref(null)

const menuItems = [
  { to: '/admin', label: '總覽', icon: 'bi-speedometer2' },
  { to: '/admin/todo', label: '待補清單', icon: 'bi-list-check' },
  { to: '/admin/reports', label: '訪客回報', icon: 'bi-flag' },
  { to: '/admin/anime', label: '動畫管理', icon: 'bi-film' },
  { to: '/admin/expiring', label: '下架發布', icon: 'bi-hourglass-split' },
  { to: '/admin/csv', label: 'CSV 批次修改', icon: 'bi-filetype-csv' },
  { to: '/admin/platforms', label: '平台規則', icon: 'bi-link-45deg' },
]

/** 開啟手機選單，並把鍵盤焦點移到選單裡，方便使用鍵盤與螢幕閱讀器的人操作。 */
async function openMenu() {
  isMenuOpen.value = true
  // nextTick 會等 Vue 更新完畫面，這時關閉按鈕才看得到、才能取得焦點。
  await nextTick()
  closeButton.value.focus()
}

/** 關閉手機選單，並把鍵盤焦點還給開啟按鈕。 */
function closeMenu() {
  isMenuOpen.value = false
  openButton.value.focus()
}

/** 登出：清除 Token 並回到登入頁。 */
function logout() {
  clearAdminSession()
  router.push('/admin-login')
}

// 點選連結換頁後，自動收起手機選單。
watch(
  () => route.fullPath,
  () => {
    isMenuOpen.value = false
  },
)
</script>

<template>
  <div class="admin-page d-lg-flex min-vh-100" :data-season="season">
    <header class="admin-topbar navbar d-lg-none px-3" data-bs-theme="dark">
      <span class="navbar-brand">AniTW 後台</span>
      <button
        ref="openButton"
        class="navbar-toggler"
        type="button"
        aria-controls="admin-menu"
        :aria-expanded="isMenuOpen"
        aria-label="開啟後台選單"
        @click="openMenu"
      >
        <span class="navbar-toggler-icon"></span>
      </button>
    </header>

    <aside
      id="admin-menu"
      class="admin-menu offcanvas-lg offcanvas-start flex-shrink-0"
      data-bs-theme="dark"
      :class="{ show: isMenuOpen }"
      aria-labelledby="admin-menu-title"
      @keydown.esc="closeMenu"
    >
      <div class="offcanvas-header">
        <h2 id="admin-menu-title" class="offcanvas-title h5">AniTW 後台</h2>
        <button
          ref="closeButton"
          class="btn-close btn-close-white d-lg-none"
          type="button"
          aria-label="關閉選單"
          @click="closeMenu"
        ></button>
      </div>

      <nav class="offcanvas-body flex-column p-3" aria-label="後台導覽">
        <h2 class="h4 px-3 py-2 d-none d-lg-block">AniTW 後台</h2>
        <ul class="nav nav-pills flex-column w-100">
          <li v-for="item in menuItems" :key="item.to" class="nav-item">
            <RouterLink class="nav-link link-light py-2" exact-active-class="active" :to="item.to">
              <i class="bi me-2" :class="item.icon" aria-hidden="true"></i>{{ item.label }}
            </RouterLink>
          </li>
        </ul>
        <hr class="w-100" />
        <RouterLink class="nav-link link-light px-3 py-2" to="/">
          <i class="bi bi-box-arrow-left me-2" aria-hidden="true"></i>返回前台
        </RouterLink>
        <button class="nav-link link-light px-3 py-2 text-start" type="button" @click="logout">
          <i class="bi bi-power me-2" aria-hidden="true"></i>登出
        </button>
      </nav>
    </aside>

    <!-- 手機選單後方的半透明遮罩，點一下就會關閉選單 -->
    <div v-if="isMenuOpen" class="offcanvas-backdrop fade show d-lg-none" @click="closeMenu"></div>

    <!-- min-width: 0 讓之後的寬表格在自己的區塊內捲動，不會撐破整個頁面 -->
    <main class="admin-content flex-grow-1 p-3 p-lg-4">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.admin-page {
  background: var(--site-mist);
}

/* Bootstrap 在電腦版會強制把 offcanvas-lg 變成透明，所以這裡需要 !important。 */
.admin-topbar,
.admin-menu {
  background: var(--site-ink) !important;
  color: #fff;
}

.admin-menu .nav-link.active {
  background: var(--season-color);
  color: var(--site-ink) !important;
}

.admin-content {
  min-width: 0;
}

/* 電腦版固定左側選單寬度；手機版寬度由 Bootstrap 決定。 */
@media (min-width: 992px) {
  .admin-menu {
    /* 內容很長時，選單會固定在畫面上，不用捲回最上面才能換頁。 */
    position: sticky;
    top: 0;
    width: 240px;
    height: 100vh;
  }
}
</style>
