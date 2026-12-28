<script setup>
// 我的想看清單，網址是 /watchlist。資料只存在訪客自己的瀏覽器。
import AnimeGrid from '../components/AnimeGrid.vue'
import { usePageTitle } from '../composables/usePageTitle.js'
import { useWatchlist } from '../composables/useWatchlist.js'

usePageTitle('想看清單')

const { watchlist } = useWatchlist()
</script>

<template>
  <h1 class="page-title mb-2">想看清單</h1>
  <p class="text-body-secondary mb-4">
    清單只存在這個瀏覽器。清除瀏覽資料或換裝置後，就看不到原本的清單。
  </p>

  <AnimeGrid v-if="watchlist.length > 0" :items="watchlist" />
  <div v-else class="alert alert-light">
    <p>清單還是空的。點動畫封面右上角的書籤，就能把作品存在這裡。</p>
    <RouterLink class="btn btn-primary" to="/archive">找動畫</RouterLink>
  </div>
</template>
