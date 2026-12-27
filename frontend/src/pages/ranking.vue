<script setup>
// 人氣排行榜，網址是 /ranking?type=season。
// 排序與顯示的數字都只用 AniList，避免出現「分數高卻排在後面」的混淆。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import CoverImage from '../components/CoverImage.vue'
import ErrorMessage from '../components/ErrorMessage.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { usePagedAnime } from '../composables/usePagedAnime.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { useRouteWatch } from '../composables/useRouteWatch.js'
import { getJson } from '../services/apiClient.js'
import { formatNumber, getFormatLabel } from '../utils/textHelper.js'

usePageTitle('排行榜')

const rankingTypes = [
  { value: 'season', label: '本季人氣', note: '依 AniList 收藏人數排序' },
  { value: 'popularity', label: '歷年人氣', note: '依 AniList 收藏人數排序' },
  {
    value: 'score',
    label: '歷年高評分',
    note: '依 AniList 評分排序，只列出超過 10,000 人收藏的作品',
  },
]

const route = useRoute()
// 網址沒有寫類型，或寫了不存在的類型時，顯示本季人氣。
const activeType = computed(
  () => rankingTypes.find((type) => type.value === route.query.type) ?? rankingTypes[0],
)

const { items, hasNextPage, isLoading, errorMessage, reload, loadMore } = usePagedAnime((page) =>
  getJson('/api/anime/ranking', { type: activeType.value.value, page }),
)

useRouteWatch(() => activeType.value.value, reload)
</script>

<template>
  <h1 class="h2 mb-3">排行榜</h1>

  <ul class="nav nav-tabs mb-3">
    <li v-for="type in rankingTypes" :key="type.value" class="nav-item">
      <RouterLink
        class="nav-link"
        :class="{ active: type.value === activeType.value }"
        :aria-current="type.value === activeType.value ? 'page' : undefined"
        :to="{ query: { type: type.value } }"
      >
        {{ type.label }}
      </RouterLink>
    </li>
  </ul>
  <p class="text-body-secondary">{{ activeType.note }}</p>

  <ol class="list-unstyled mb-0">
    <li v-for="(anime, index) in items" :key="anime.anilistId" class="ranking-item">
      <span class="ranking-number" :class="{ 'is-top': index < 3 }">{{ index + 1 }}</span>
      <CoverImage class="ranking-cover" :src="anime.coverImage" />

      <div class="ranking-text">
        <h2 class="h6 mb-1 text-clamp-2">
          <RouterLink
            class="stretched-link text-reset text-decoration-none"
            :to="`/anime/${anime.anilistId}`"
          >
            {{ anime.title }}
          </RouterLink>
        </h2>
        <p class="small text-body-secondary mb-0">
          {{ getFormatLabel(anime.format) }}
          <span v-if="anime.seasonYear" class="ms-2">{{ anime.seasonYear }} 年</span>
        </p>
      </div>

      <!-- 用什麼排序，就顯示什麼數字 -->
      <p class="ranking-value mb-0">
        <template v-if="activeType.value === 'score'">
          <strong>{{ anime.averageScore ?? '尚無評分' }}</strong>
          <span v-if="anime.averageScore" class="small text-body-secondary">／100</span>
        </template>
        <template v-else>
          <strong>{{ formatNumber(anime.popularity) }}</strong>
          <span class="small text-body-secondary d-block">人收藏</span>
        </template>
      </p>
    </li>
  </ol>

  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" class="mt-4" :message="errorMessage" @retry="loadMore" />
  <div v-else-if="hasNextPage" class="text-center mt-4">
    <button class="btn btn-outline-primary px-5" type="button" @click="loadMore">載入更多</button>
  </div>
</template>

<style scoped>
.nav-link {
  color: var(--site-ink);
}

.nav-link.active {
  font-weight: 700;
}

.ranking-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem 0;
  border-bottom: 1px solid #e6dfed;
}

.ranking-item:hover {
  background: var(--site-mist);
}

.ranking-number {
  flex: 0 0 2.25rem;
  font-size: 1.125rem;
  font-weight: 700;
  text-align: center;
}

.ranking-number.is-top {
  color: var(--site-coral);
  font-size: 1.75rem;
  font-weight: 900;
}

.ranking-cover {
  flex: 0 0 52px;
}

/* min-width: 0 讓長標題可以換行，不會把版面撐寬。 */
.ranking-text {
  flex-grow: 1;
  min-width: 0;
}

.ranking-value {
  flex-shrink: 0;
  text-align: right;
}

@media (min-width: 768px) {
  .ranking-item {
    gap: 1.25rem;
  }

  .ranking-cover {
    flex-basis: 64px;
  }
}
</style>
