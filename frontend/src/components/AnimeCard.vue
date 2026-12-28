<script setup>
// 動畫卡片：封面、標題、AniList 評分，以及「在台灣能不能看」。
// 首頁、歷年總覽、搜尋與想看清單都使用這個元件。
import { computed } from 'vue'
import CoverImage from './CoverImage.vue'
import WatchlistButton from './WatchlistButton.vue'
import { getFormatLabel, getPlatformText } from '../utils/textHelper.js'

const props = defineProps({
  anime: { type: Object, required: true },
})

const platformText = computed(() => getPlatformText(props.anime))
</script>

<template>
  <article class="anime-card position-relative">
    <CoverImage :src="anime.coverImage" />
    <!-- 按鈕要疊在整張卡片的連結上面，才能單獨點擊 -->
    <WatchlistButton class="card-bookmark" :anime="anime" icon-only />

    <h3 class="h6 mt-2 mb-1 text-clamp-2">
      <!-- stretched-link 讓整張卡片都可以點 -->
      <RouterLink
        class="stretched-link text-reset text-decoration-none"
        :to="`/anime/${anime.anilistId}`"
      >
        {{ anime.title }}
      </RouterLink>
    </h3>

    <p class="small text-body-secondary mb-1">
      <span v-if="anime.averageScore">
        <i class="bi bi-star-fill score-star me-1" aria-hidden="true"></i>
        <span class="visually-hidden">AniList 評分</span>
        <strong class="score text-body">{{ anime.averageScore }}</strong>
      </span>
      <span v-else>尚無評分</span>
      <span class="ms-2">{{ getFormatLabel(anime.format) }}</span>
    </p>

    <p
      v-if="platformText"
      class="small mb-0 text-clamp-2"
      :class="anime.streamingStatus === 'available' ? 'platform-available' : 'text-body-secondary'"
    >
      <i
        v-if="anime.streamingStatus === 'available'"
        class="bi bi-play-circle-fill"
        aria-hidden="true"
      ></i>
      {{ platformText }}
    </p>
  </article>
</template>

<style scoped>
/* 滑鼠移過時，封面外圍出現季節色外框。用 outline 不會推動其他內容。 */
.anime-card :deep(.cover) {
  outline: 0 solid var(--season-color);
}

.anime-card:hover :deep(.cover) {
  outline-width: 5px;
}

.card-bookmark {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
}

.score-star {
  color: var(--season-color);
}

.score {
  font-family: var(--site-number-font);
  font-weight: 800;
}

.platform-available {
  color: var(--season-color);
  font-weight: 700;
}
</style>
