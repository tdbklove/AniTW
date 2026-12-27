<script setup>
// 動畫卡片的排列方式：手機一列 2 張、平板 4 張、電腦 5 到 6 張。
import AnimeCard from './AnimeCard.vue'

defineProps({
  items: { type: Array, required: true },
})
</script>

<template>
  <div class="row row-cols-2 row-cols-md-4 row-cols-lg-5 row-cols-xl-6 g-3 gy-4">
    <div v-for="anime in items" :key="anime.anilistId" class="col">
      <AnimeCard :anime="anime" />
    </div>
  </div>
</template>
