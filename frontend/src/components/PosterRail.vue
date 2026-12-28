<script setup>
// 橫向滑動的排行海報，海報旁邊有大大的名次，用在首頁的「本季人氣排行」。
// 手機用手指滑動；電腦可以按左右箭頭，也可以用滾輪或觸控板。
import { ref } from 'vue'
import CoverImage from './CoverImage.vue'
import WatchlistButton from './WatchlistButton.vue'
import { getPlatformText } from '../utils/textHelper.js'

defineProps({
  title: { type: String, required: true },
  items: { type: Array, required: true },
})

const listRef = ref(null)

/** 往左（-1）或往右（1）滑動大約一個畫面的寬度。 */
function slide(direction) {
  const list = listRef.value
  list.scrollBy({ left: direction * list.clientWidth * 0.8, behavior: 'smooth' })
}
</script>

<template>
  <section>
    <div class="d-flex align-items-center justify-content-between gap-3 mb-3">
      <h2 class="h3 mb-0">{{ title }}</h2>
      <div class="d-flex align-items-center gap-2">
        <slot name="action" />
        <!-- 手機直接用手指滑，所以只在電腦版顯示箭頭 -->
        <div class="d-none d-lg-flex gap-2">
          <button class="rail-arrow" type="button" aria-label="往左看" @click="slide(-1)">
            <i class="bi bi-chevron-left" aria-hidden="true"></i>
          </button>
          <button class="rail-arrow" type="button" aria-label="往右看" @click="slide(1)">
            <i class="bi bi-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    </div>

    <ol ref="listRef" class="rail">
      <li v-for="(anime, index) in items" :key="anime.anilistId" class="rail-item">
        <span class="rail-rank" aria-hidden="true">{{ index + 1 }}</span>
        <article class="rail-card">
          <CoverImage class="rail-cover" :src="anime.coverImage" />
          <WatchlistButton class="rail-bookmark" :anime="anime" icon-only />
          <h3 class="h6 text-clamp-2 mt-2 mb-1">
            <RouterLink class="stretched-link" :to="`/anime/${anime.anilistId}`">
              <span class="visually-hidden">第 {{ index + 1 }} 名：</span>
              {{ anime.title }}
            </RouterLink>
          </h3>
          <p
            class="small text-clamp-2 mb-0"
            :class="anime.streamingStatus === 'available' ? 'rail-available' : 'rail-muted'"
          >
            {{ getPlatformText(anime) }}
          </p>
        </article>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.rail {
  display: flex;
  gap: 0.875rem;
  /* 右邊延伸到畫面邊緣，露出半張海報，讓人知道還可以往右滑。 */
  margin-right: calc(50% - 50vw);
  margin-bottom: 0;
  padding: 0.375rem 1rem 0.75rem 0.375rem;
  margin-left: -0.375rem;
  overflow-x: auto;
  list-style: none;
  scroll-padding-left: 0.375rem;
  scroll-snap-type: x proximity;
  scrollbar-color: rgb(255 255 255 / 30%) transparent;
  scrollbar-width: thin;
}

.rail-item {
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  scroll-snap-align: start;
}

.rail-card {
  position: relative;
  z-index: 1;
  width: clamp(8.5rem, 14vw, 10.75rem);
}

/* 名次只有外框線。paint-order 先畫線再填色，數字內部才不會出現多餘的線條。 */
.rail-rank {
  align-self: flex-start;
  /* 海報比例是 2:3，用同樣的寬度算出高度，數字才會對齊海報底部。 */
  height: calc(clamp(8.5rem, 14vw, 10.75rem) * 1.5);
  margin-right: -0.06em;
  color: var(--site-bg);
  font-family: var(--site-number-font);
  font-size: clamp(7rem, 13vw, 11rem);
  font-weight: 900;
  letter-spacing: -0.06em;
  line-height: 1;
  display: flex;
  align-items: flex-end;
  -webkit-text-stroke: 8px var(--season-color);
  paint-order: stroke fill;
  user-select: none;
}

.rail-card a {
  color: #fff;
  text-decoration: none;
}

.rail-cover {
  outline: 0 solid var(--season-color);
}

.rail-card:hover .rail-cover {
  outline-width: 4px;
}

.rail-bookmark {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
}

.rail-available {
  color: var(--season-color);
  font-weight: 700;
}

.rail-muted {
  color: var(--bs-secondary-color);
}

.rail-arrow {
  width: 44px;
  height: 44px;
  border: 1px solid rgb(255 255 255 / 40%);
  border-radius: 50%;
  background: transparent;
  color: #fff;
}

.rail-arrow:hover {
  background: #fff;
  color: var(--site-ink);
}
</style>
