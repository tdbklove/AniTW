<script setup>
// 搜尋結果，網址是 /search?q=關鍵字，由導覽列的搜尋框前往。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AnimeGrid from '../components/AnimeGrid.vue'
import ErrorMessage from '../components/ErrorMessage.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useApiData } from '../composables/useApiData.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { useRouteWatch } from '../composables/useRouteWatch.js'
import { getJson } from '../services/apiClient.js'

const route = useRoute()
const keyword = computed(() => (typeof route.query.q === 'string' ? route.query.q.trim() : ''))

usePageTitle(() => (keyword.value ? `搜尋「${keyword.value}」` : '搜尋動畫'))

const { data, isLoading, errorMessage, load } = useApiData(() =>
  getJson('/api/anime/search', { q: keyword.value }),
)

useRouteWatch(
  () => keyword.value,
  () => {
    if (keyword.value) {
      load()
    }
  },
)
</script>

<template>
  <h1 class="h2 mb-4 text-break">{{ keyword ? `搜尋「${keyword}」` : '搜尋動畫' }}</h1>

  <p v-if="!keyword" class="alert alert-light border">
    在上方搜尋框輸入動畫名稱，中文、日文或英文都可以。
  </p>
  <LoadingSpinner v-else-if="isLoading" text="搜尋中…" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />
  <AnimeGrid v-else-if="data?.items.length" :items="data.items" />
  <p v-else-if="data" class="alert alert-light border">
    找不到符合的動畫。試試較短的關鍵字，或改用日文、英文名稱。
  </p>
</template>
