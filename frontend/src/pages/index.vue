<script setup>
// 網站首頁，網址是 /。顯示本季人氣動畫與即將下架的作品。
import { computed, onMounted } from 'vue'
import AnimeGrid from '../components/AnimeGrid.vue'
import CoverImage from '../components/CoverImage.vue'
import ErrorMessage from '../components/ErrorMessage.vue'
import ExpiringList from '../components/ExpiringList.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useApiData } from '../composables/useApiData.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { getJson } from '../services/apiClient.js'
import { getCountdown } from '../utils/countdownHelper.js'
import { getCurrentSeason, getSeasonLabel } from '../utils/seasonHelper.js'

// 給空字串時，分頁標題會顯示網站名稱。
usePageTitle('')

const { year, season } = getCurrentSeason()
const seasonAnime = useApiData(() => getJson('/api/anime/season', { year, season }))
const featured = useApiData(() => getJson('/api/anime/featured'))
const expiring = useApiData(() => getJson('/api/anime/expiring'))

const animeList = computed(() => seasonAnime.data.value?.items ?? [])
// 前三名放在最上方，其餘 18 部放在下方，避免重複出現。
const topAnime = computed(() => animeList.value.slice(0, 3))
const otherAnime = computed(() => animeList.value.slice(3, 21))

// 首頁只預覽最接近到期的 4 筆，不顯示已經到期的作品。
const expiringPreview = computed(() =>
  (expiring.data.value?.items ?? [])
    .filter((item) => !getCountdown(item.link.expireAt).isExpired)
    .slice(0, 4),
)

// API 分開載入，其中一支失敗時，另一區仍然可以顯示。
onMounted(() => {
  seasonAnime.load()
  expiring.load()
  featured.load()
})
</script>

<template>
  <section class="season-hero mb-5">
    <div class="season-text">
      <h1 class="season-title">{{ getSeasonLabel(year, season) }}</h1>
      <p class="mb-4">這季大家在追什麼，台灣可以在哪裡看，都整理在這裡。</p>
      <RouterLink class="btn btn-warning" :to="{ path: '/archive', query: { year, season } }">
        看整季動畫
      </RouterLink>
    </div>

    <ol v-if="topAnime.length > 0" class="season-top" aria-label="本季人氣前三名">
      <li v-for="anime in topAnime" :key="anime.anilistId">
        <RouterLink class="season-top-link" :to="`/anime/${anime.anilistId}`">
          <CoverImage :src="anime.coverImage" eager />
          <span class="text-clamp-2 small mt-2">{{ anime.title }}</span>
        </RouterLink>
      </li>
    </ol>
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
    <h2 class="h4 mb-3">更多本季人氣動畫</h2>
    <LoadingSpinner v-if="seasonAnime.isLoading.value" />
    <ErrorMessage
      v-else-if="seasonAnime.errorMessage.value"
      :message="seasonAnime.errorMessage.value"
      @retry="seasonAnime.load"
    />
    <AnimeGrid v-else :items="otherAnime" />
  </section>
</template>

<style scoped>
.season-hero {
  display: grid;
  gap: 1.5rem;
  padding: 1.5rem;
  border-radius: 10px;
  background: var(--site-ink);
  color: #fff;
}

.season-title {
  font-size: clamp(2.5rem, 7vw, 4.5rem);
  font-weight: 900;
  line-height: 1.1;
}

.season-top {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.season-top-link {
  display: block;
  color: #fff;
  text-decoration: none;
}

.season-top-link:hover {
  color: var(--site-yellow);
}

@media (min-width: 768px) {
  .season-hero {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    align-items: center;
    padding: 2.5rem;
  }
}
</style>
