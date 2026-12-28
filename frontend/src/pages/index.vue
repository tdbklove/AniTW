<script setup>
// 網站首頁，網址是 /。由上到下是雜誌風主視覺、人氣排行、今天播出與即將下架。
import { computed, onMounted } from 'vue'
import AnimeGrid from '../components/AnimeGrid.vue'
import ErrorMessage from '../components/ErrorMessage.vue'
import ExpiringList from '../components/ExpiringList.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import MagazineCover from '../components/MagazineCover.vue'
import PosterRail from '../components/PosterRail.vue'
import ScheduleItem from '../components/ScheduleItem.vue'
import { useApiData } from '../composables/useApiData.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { getJson } from '../services/apiClient.js'
import { getCountdown } from '../utils/countdownHelper.js'
import {
  getCurrentSeason,
  getRecentSeasons,
  getSeasonLabel,
  seasonOptions,
} from '../utils/seasonHelper.js'

// 給空字串時，分頁標題會顯示網站名稱。
usePageTitle('')

const { year, season } = getCurrentSeason()
// 大標題把年份和「秋番」分開顯示，所以另外取出季節名稱。
const seasonName = seasonOptions.find((option) => option.value === season).label
const recentSeasons = getRecentSeasons()
const seasonAnime = useApiData(() => getJson('/api/anime/season', { year, season }))
const featured = useApiData(() => getJson('/api/anime/featured'))
const schedule = useApiData(() => getJson('/api/anime/schedule'))
const expiring = useApiData(() => getJson('/api/anime/expiring'))

const animeList = computed(() => seasonAnime.data.value?.items ?? [])
// 第一名會放在最上方的主視覺，排行仍然從第一名開始完整列出 10 部。
const rankedAnime = computed(() => animeList.value.slice(0, 10))
// 只列出已經確認有台灣平台的作品，最多 12 部（電腦版剛好兩排）。
const availableAnime = computed(() =>
  animeList.value.filter((anime) => anime.streamingStatus === 'available').slice(0, 12),
)

// 首頁只放今天人氣最高的 8 部，再依播出時間排列；完整內容在節目表頁面。
const todayItems = computed(() => {
  const today = schedule.data.value?.days.find((day) => day.isToday)
  return [...(today?.items ?? [])]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 8)
    .sort((a, b) => a.airingAt - b.airingAt)
})

// 首頁只預覽最接近到期的 4 筆，不顯示已經到期的作品。
const expiringPreview = computed(() =>
  (expiring.data.value?.items ?? [])
    .filter((item) => !getCountdown(item.link.expireAt).isExpired)
    .slice(0, 4),
)

// API 分開載入，其中一支失敗時，另一區仍然可以顯示。
onMounted(() => {
  seasonAnime.load()
  schedule.load()
  expiring.load()
  featured.load()
})
</script>

<template>
  <MagazineCover :year="year" :season="season" :season-name="seasonName" :anime="animeList[0]" />

  <div class="rail-section">
    <LoadingSpinner v-if="seasonAnime.isLoading.value" />
    <ErrorMessage
      v-else-if="seasonAnime.errorMessage.value"
      :message="seasonAnime.errorMessage.value"
      @retry="seasonAnime.load"
    />
    <PosterRail v-else title="本季人氣排行" :items="rankedAnime">
      <template #action>
        <RouterLink class="btn btn-primary btn-sm" to="/ranking">看完整排行</RouterLink>
      </template>
    </PosterRail>
  </div>

  <section v-if="availableAnime.length > 0" class="py-5">
    <h2 class="h3 mb-3">台灣現在就能看</h2>
    <AnimeGrid :items="availableAnime" />
  </section>

  <section v-if="todayItems.length > 0" class="season-band today-band">
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <h2 class="page-title mb-0">今天播出</h2>
      <RouterLink class="btn btn-primary" to="/schedule">看一週節目表</RouterLink>
    </div>
    <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-4 gx-4 gy-2">
      <div v-for="item in todayItems" :key="item.anilistId" class="col">
        <ScheduleItem :item="item" wide />
      </div>
    </div>
  </section>

  <section v-if="expiringPreview.length > 0" class="mb-5">
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <h2 class="h4 mb-0">快下架了，先看這些</h2>
      <RouterLink class="btn btn-outline-primary btn-sm" to="/expiring">看全部下架倒數</RouterLink>
    </div>
    <ExpiringList :items="expiringPreview" />
  </section>

  <section v-if="featured.data.value?.items.length" class="mb-5">
    <h2 class="h4 mb-3">站長精選</h2>
    <AnimeGrid :items="featured.data.value.items" />
  </section>

  <section>
    <h2 class="h4 mb-3">翻翻最近四季</h2>
    <div class="row row-cols-2 row-cols-md-4 g-2 g-md-3">
      <div v-for="item in recentSeasons" :key="item.season" class="col">
        <RouterLink
          class="season-tile"
          :data-season="item.season"
          :to="{ path: '/archive', query: item }"
        >
          {{ getSeasonLabel(item.year, item.season) }}
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rail-section {
  padding-block: 2.5rem 2rem;
}

.today-band {
  margin-top: 0;
  margin-bottom: 3rem;
  padding-block: 2.5rem;
}

.season-tile {
  display: flex;
  align-items: end;
  min-height: 6.5rem;
  padding: 0.75rem 1rem;
  border-radius: var(--site-radius);
  background: var(--season-deep);
  color: #fff;
  font-size: 1.375rem;
  font-weight: 900;
  text-decoration: none;
}

.season-tile:hover {
  background: var(--season-color);
  color: var(--site-ink);
}
</style>
