<script setup>
// 歷年／每季動畫總覽，網址是 /archive?year=2026&season=FALL&sort=popularity。
// 篩選條件放在網址，重新整理、按上一頁或分享連結時都能保留。
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AnimeGrid from '../components/AnimeGrid.vue'
import ErrorMessage from '../components/ErrorMessage.vue'
import InfiniteScroll from '../components/InfiniteScroll.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import SeasonSelector from '../components/SeasonSelector.vue'
import { usePagedAnime } from '../composables/usePagedAnime.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { useRouteWatch } from '../composables/useRouteWatch.js'
import { getJson } from '../services/apiClient.js'
import { getCurrentSeason, getSeasonLabel } from '../utils/seasonHelper.js'

const route = useRoute()
const router = useRouter()
const currentSeason = getCurrentSeason()

// 網址沒有寫條件時，預設顯示本季、依人氣排序。
const filters = computed(() => ({
  year: Number(route.query.year) || currentSeason.year,
  season: String(route.query.season ?? currentSeason.season),
  sort: String(route.query.sort ?? 'popularity'),
}))
const seasonLabel = computed(() => getSeasonLabel(filters.value.year, filters.value.season))

usePageTitle(() => `${seasonLabel.value}動畫`)

const { items, hasNextPage, isLoading, errorMessage, reload, loadMore } = usePagedAnime((page) =>
  getJson('/api/anime/season', { ...filters.value, page }),
)

/** 篩選器改變時只更新網址，下面的 useRouteWatch 會負責重新載入。 */
function updateFilters(changes) {
  router.push({ query: { ...filters.value, ...changes } })
}

// 轉成文字再比較，內容真的改變時才會重新載入。
useRouteWatch(() => JSON.stringify(filters.value), reload)
</script>

<template>
  <!-- 選哪一季，標題區就換成那一季的顏色 -->
  <header class="season-band mb-4" :data-season="filters.season">
    <h1 class="page-title season-title mb-3">{{ seasonLabel }}動畫</h1>
    <SeasonSelector v-bind="filters" @change="updateFilters" />
  </header>

  <AnimeGrid v-if="items.length > 0" :items="items" />
  <p v-else-if="!isLoading && !errorMessage" class="alert alert-light">
    這一季還沒有動畫資料，請換一個季度看看。
  </p>

  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" class="mt-4" :message="errorMessage" @retry="loadMore" />
  <InfiniteScroll v-else-if="hasNextPage" @load="loadMore" />
</template>

<style scoped>
.season-title {
  color: var(--season-color);
}
</style>
