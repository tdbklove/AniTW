<script setup>
// 後台列表共用的動畫資訊：封面小圖、標題、日文原名、類型與年份。
import CoverImage from './CoverImage.vue'
import { getFormatLabel } from '../utils/textHelper.js'

defineProps({
  anime: { type: Object, required: true },
})
</script>

<template>
  <div class="d-flex gap-3 align-items-start text-start">
    <CoverImage class="summary-cover" :src="anime.coverImage" />
    <div class="summary-text">
      <p class="fw-bold mb-0">{{ anime.title }}</p>
      <p v-if="anime.titleNative !== anime.title" class="small text-body-secondary mb-1">
        {{ anime.titleNative }}
      </p>
      <p class="small mb-0">
        <span class="badge text-bg-light border me-2">{{ getFormatLabel(anime.format) }}</span>
        <span v-if="anime.seasonYear" class="me-2">{{ anime.seasonYear }} 年</span>
        <span class="text-body-secondary">ID {{ anime.anilistId }}</span>
      </p>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.summary-cover {
  flex: 0 0 48px;
}

.summary-text {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
