<script setup>
// 動畫卡片：封面、標題、AniList 評分，以及「在台灣能不能看」。
// 首頁、歷年總覽、搜尋與想看清單都使用這個元件。
import { computed } from 'vue'
import CoverImage from './CoverImage.vue'
import WatchlistButton from './WatchlistButton.vue'
import { getFormatLabel, getShortPlatformName } from '../utils/textHelper.js'

const props = defineProps({
  anime: { type: Object, required: true },
})

// 想看清單沒有平台資料，所以 streamingStatus 可能是空的，這時不顯示平台文字。
const platformText = computed(() => {
  const { streamingStatus, links } = props.anime

  if (streamingStatus === 'available') {
    // Set 用來去除重複名稱，例如同一平台有國語版與日語版兩個連結。
    const names = [
      ...new Set(
        links
          .filter((link) => link.regions.includes('TW'))
          .map((link) => getShortPlatformName(link.platformName)),
      ),
    ]
    return names.length > 2 ? `${names[0]}等 ${names.length} 個平台` : names.join('、')
  }

  const messages = {
    region_unconfirmed: '台灣能否觀看待確認',
    none_confirmed: '台灣沒有已知的正版平台',
    unknown: '平台資料整理中',
  }
  return messages[streamingStatus] ?? ''
})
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
        <i class="bi bi-star-fill score-star" aria-hidden="true"></i>
        <span class="visually-hidden">AniList 評分</span>
        <strong class="text-body">{{ anime.averageScore }}</strong>
      </span>
      <span v-else>尚無評分</span>
      <span class="ms-2">{{ getFormatLabel(anime.format) }}</span>
    </p>

    <p
      v-if="platformText"
      class="small mb-0 text-clamp-2"
      :class="anime.streamingStatus === 'available' ? 'platform-available' : 'text-body-secondary'"
    >
      {{ platformText }}
    </p>
  </article>
</template>

<style scoped>
.card-bookmark {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
}

.score-star {
  color: #b87900;
}

.platform-available {
  color: var(--site-teal);
  font-weight: 700;
}

.anime-card:hover h3 {
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
