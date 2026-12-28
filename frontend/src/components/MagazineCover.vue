<script setup>
// 首頁最上方的主視覺：像雜誌封面一樣，把超大的「秋番」和本季第一名的海報疊在一起。
// 捲動時，大字與海報會用不同速度移動（滾動視差）。
import { computed, ref } from 'vue'
import CoverImage from './CoverImage.vue'
import { useParallax } from '../composables/useParallax.js'
import { formatNumber, getPlatformText } from '../utils/textHelper.js'

const props = defineProps({
  year: { type: Number, required: true },
  season: { type: String, required: true },
  // 例如「秋番」，會拆成兩個字分開擺放。
  seasonName: { type: String, required: true },
  // 本季第一名；資料還沒載入時是 undefined。
  anime: { type: Object, default: undefined },
})

const letters = computed(() => [...props.seasonName])
const sectionRef = ref(null)
useParallax(sectionRef)
</script>

<template>
  <section ref="sectionRef" class="magazine-cover">
    <!-- 大字拆成兩個元素，螢幕閱讀器會唸得很奇怪，所以改用 aria-label 提供完整文字 -->
    <h1 class="cover-letters" :aria-label="`${year} ${seasonName}`">
      <span class="letter letter-first" aria-hidden="true">{{ letters[0] }}</span>
      <span class="letter letter-second" aria-hidden="true">{{ letters[1] }}</span>
    </h1>

    <div class="cover-poster">
      <template v-if="anime">
        <RouterLink :to="`/anime/${anime.anilistId}`" :aria-label="`查看${anime.title}`">
          <CoverImage class="poster-image" :src="anime.coverImage" eager />
        </RouterLink>
        <p class="cover-sticker mb-0">{{ formatNumber(anime.popularity) }}<br />人收藏</p>
      </template>
    </div>

    <div class="cover-intro">
      <p class="cover-year mb-2" aria-hidden="true">{{ year }}</p>
      <p class="cover-question mb-3">這一季，<br />先看哪一部？</p>
      <RouterLink
        class="btn btn-primary btn-lg"
        :to="{ path: '/archive', query: { year, season } }"
      >
        看整季動畫
      </RouterLink>
    </div>

    <div v-if="anime" class="cover-winner">
      <p class="fw-bold mb-1">本季人氣第 1 名</p>
      <h2 class="winner-title text-clamp-3">
        <RouterLink class="text-reset text-decoration-none" :to="`/anime/${anime.anilistId}`">
          {{ anime.title }}
        </RouterLink>
      </h2>
      <p class="mb-0">{{ getPlatformText(anime) }}</p>
    </div>
  </section>
</template>

<style scoped>
/* 手機版由上到下排列；電腦版改成三欄，海報在中間。 */
.magazine-cover {
  --parallax: 0px;
  position: relative;
  display: grid;
  gap: 1.5rem;
  margin-top: -1.5rem;
  padding-block: 1rem 3.5rem;
  /* 大字捲動時會往下移，超出這個區塊的部分要裁掉，才不會蓋到下面的排行榜。 */
  overflow-y: clip;
}

.cover-letters {
  display: flex;
  justify-content: space-between;
  margin: 0;
  color: var(--season-deep);
  font-family: var(--site-cover-font);
  font-weight: 900;
  line-height: 1;
  user-select: none;
}

.letter {
  font-size: min(46vw, 21rem);
  letter-spacing: -0.04em;
}

/* 數字越大移動越慢，看起來離我們越遠。 */
.letter-first {
  transform: translateY(calc(var(--parallax) * 0.42));
}

.letter-second {
  transform: translateY(calc(var(--parallax) * 0.18));
}

.cover-poster {
  position: relative;
  z-index: 1;
  width: min(68%, 22rem);
  aspect-ratio: 2 / 3;
  margin: min(-14vw, -3rem) auto 0;
  background: var(--site-mist);
  transform: translateY(calc(var(--parallax) * -0.08));
}

.cover-poster :deep(.poster-image) {
  border-radius: 0;
}

.cover-sticker {
  position: absolute;
  right: -2.5rem;
  bottom: -1.5rem;
  display: grid;
  place-content: center;
  width: 7.5rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--season-color);
  color: var(--site-ink);
  font-family: var(--site-number-font);
  font-size: 1.125rem;
  font-weight: 900;
  line-height: 1.25;
  text-align: center;
  /* 貼紙比海報更靠近我們，所以移動比較快，並且跟著捲動旋轉。 */
  transform: translateY(calc(var(--parallax) * -0.12))
    rotate(calc(10deg + var(--parallax) / 1px * 0.06deg));
}

.cover-intro,
.cover-winner {
  position: relative;
  z-index: 2;
}

.cover-winner {
  order: 1;
}

.cover-intro {
  order: 2;
}

.cover-year,
.cover-question {
  font-weight: 900;
  line-height: 1.25;
}

.cover-year {
  display: none;
  font-family: var(--site-number-font);
  font-size: clamp(3.5rem, 7vw, 5.5rem);
  line-height: 1;
}

.cover-question {
  font-size: 1.625rem;
}

.winner-title {
  font-size: clamp(1.625rem, 3.2vw, 2.625rem);
  font-weight: 900;
  line-height: 1.15;
}

.text-clamp-3 {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

@media (min-width: 768px) {
  .magazine-cover {
    grid-template-columns: minmax(0, 1fr) 36% minmax(0, 1fr);
    column-gap: 1.75rem;
    padding-block: 2.5rem 5rem;
  }

  /* 大字鋪在最底層：第一個字在左上，第二個字在右下。 */
  .cover-letters {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .letter {
    position: absolute;
    font-size: min(32vw, 26rem);
  }

  .letter-first {
    top: 0.5rem;
    left: -0.04em;
  }

  .letter-second {
    right: -0.02em;
    bottom: 2.5rem;
  }

  .cover-poster {
    grid-column: 2;
    grid-row: 1;
    width: 100%;
    margin: 0;
  }

  .cover-intro {
    grid-column: 1;
    grid-row: 1;
    align-self: end;
  }

  .cover-winner {
    grid-column: 3;
    grid-row: 1;
    align-self: start;
  }

  .cover-year {
    display: block;
  }
}

@media (min-width: 992px) {
  .cover-sticker {
    width: 9.5rem;
    font-size: 1.375rem;
  }
}
</style>
