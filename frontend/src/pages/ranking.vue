<script setup>
// 人氣排行榜，網址是 /ranking?type=season。
// 排序與顯示的數字都只用 AniList，避免出現「分數高卻排在後面」的混淆。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import CoverImage from '../components/CoverImage.vue'
import ErrorMessage from '../components/ErrorMessage.vue'
import InfiniteScroll from '../components/InfiniteScroll.vue'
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
  <h1 class="page-title mb-3">排行榜</h1>

  <ul class="nav nav-pills gap-1 mb-3">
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

  <ol class="ranking-list list-unstyled mb-0">
    <li
      v-for="(anime, index) in items"
      :key="anime.anilistId"
      class="ranking-item"
      :class="{ 'is-top': index < 3 }"
    >
      <span class="ranking-number">{{ index + 1 }}</span>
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
  <InfiniteScroll v-else-if="hasNextPage" @load="loadMore" />
</template>

<style scoped>
.ranking-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem 0;
  border-bottom: 1px solid var(--site-line);
}

.ranking-item:hover {
  background: var(--site-mist);
}

.ranking-number {
  flex: 0 0 2.5rem;
  font-family: var(--site-number-font);
  font-size: 1.25rem;
  font-weight: 800;
  text-align: center;
}

.is-top .ranking-number {
  color: var(--season-color);
  font-size: 2.5rem;
  font-weight: 900;
  line-height: 1;
}

.ranking-cover {
  flex: 0 0 52px;
}

.is-top .ranking-cover {
  flex-basis: 84px;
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

.ranking-value strong {
  font-family: var(--site-number-font);
  font-size: 1.125rem;
}

@media (min-width: 768px) {
  /* 前三名並排成三欄，第 4 名以後每部動畫占滿一整列。 */
  .ranking-list {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 1rem;
  }

  .ranking-item {
    grid-column: 1 / -1;
    gap: 1.25rem;
  }

  .ranking-item.is-top {
    grid-column: auto;
    flex-wrap: wrap;
    align-items: end;
    align-content: start;
    gap: 0.75rem;
    margin-bottom: 1rem;
    padding: 1.25rem;
    border: 0;
    border-radius: var(--site-radius);
    background: var(--site-surface);
  }

  .is-top .ranking-number {
    flex-basis: auto;
    font-size: 6rem;
    line-height: 0.85;
  }

  .is-top .ranking-cover {
    flex-basis: 45%;
    order: -1;
  }

  /* 標題和數字各自占滿一列。 */
  .is-top .ranking-text,
  .is-top .ranking-value {
    flex: 0 0 100%;
    text-align: left;
  }

  .ranking-cover {
    flex-basis: 64px;
  }
}
</style>
