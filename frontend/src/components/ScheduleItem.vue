<script setup>
// 節目表的一格：時間、圖片、標題、第幾集與台灣平台。首頁「今天播出」與節目表頁面共用。
import { computed } from 'vue'
import CoverImage from './CoverImage.vue'
import { formatAiringTime, getPlatformText } from '../utils/textHelper.js'

const props = defineProps({
  item: { type: Object, required: true },
  // 設為 true 時使用橫幅大圖，用在「今天」。
  wide: { type: Boolean, default: false },
})

const episodeText = computed(() => {
  const { firstEpisode, lastEpisode, episodes } = props.item
  const range = firstEpisode === lastEpisode ? lastEpisode : `${firstEpisode}–${lastEpisode}`
  return lastEpisode === episodes ? `第 ${range} 集，完結` : `第 ${range} 集`
})
</script>

<template>
  <article class="schedule-item" :class="{ 'is-wide': wide }">
    <CoverImage
      class="schedule-image"
      :src="wide ? (item.bannerImage ?? item.coverImage) : item.coverImage"
    />
    <div class="schedule-text">
      <p class="schedule-time mb-0">{{ formatAiringTime(item.airingAt) }}</p>
      <h3 class="schedule-title text-clamp-2">
        <RouterLink class="stretched-link" :to="`/anime/${item.anilistId}`">
          {{ item.title }}
        </RouterLink>
      </h3>
      <p class="small mb-1">{{ episodeText }}</p>
      <p
        class="small mb-0"
        :class="item.streamingStatus === 'available' ? 'schedule-platform' : 'schedule-muted'"
      >
        <i
          v-if="item.streamingStatus === 'available'"
          class="bi bi-play-circle-fill"
          aria-hidden="true"
        ></i>
        {{ getPlatformText(item) }}
      </p>
    </div>
  </article>
</template>

<style scoped>
/* 手機：圖片在左、文字在右，一個畫面可以看到比較多部。 */
.schedule-item {
  position: relative;
  display: flex;
  gap: 0.875rem;
  padding-block: 0.75rem;
  border-top: 2px solid var(--site-line);
}

.schedule-item .schedule-image {
  flex: 0 0 5.25rem;
  align-self: flex-start;
  border-radius: 6px;
}

.schedule-text {
  min-width: 0;
}

.schedule-time {
  color: var(--season-color);
  font-family: var(--site-number-font);
  font-size: 1.25rem;
  font-weight: 900;
  line-height: 1.3;
}

.schedule-title {
  margin-bottom: 0.25rem;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}

.schedule-title a {
  color: inherit;
  text-decoration: none;
}

.schedule-item:hover .schedule-title a {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.schedule-platform {
  color: var(--season-color);
  font-weight: 700;
}

.schedule-muted {
  color: var(--bs-secondary-color);
}

/* 今天播出的作品，用季節色的線標示。 */
.schedule-item.is-wide {
  border-color: var(--season-color);
}

/* 橫幅版：手機仍然是左圖右文，只是圖片比較寬。 */
.schedule-item.is-wide .schedule-image {
  flex-basis: 42%;
  aspect-ratio: 16 / 10;
}

/* 沒有橫幅時會使用直式海報，偏上的位置比較容易看到人物的臉。 */
.schedule-item.is-wide .schedule-image :deep(img) {
  object-position: 50% 30%;
}

/* 畫面夠寬時，橫幅改成圖片在上、文字在下。 */
@media (min-width: 576px) {
  .schedule-item.is-wide {
    display: block;
  }

  .schedule-item.is-wide .schedule-image {
    aspect-ratio: 16 / 9;
    margin-bottom: 0.5rem;
  }
}

/* 電腦版七天並排，每一欄比較窄，所以改成上下排列。 */
@media (min-width: 992px) {
  .schedule-item {
    display: block;
  }

  .schedule-item .schedule-image {
    aspect-ratio: 4 / 5;
    margin-bottom: 0.5rem;
  }
}
</style>
