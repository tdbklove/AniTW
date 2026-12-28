<script setup>
// 動畫詳情頁，網址是 /anime/動畫編號，例如 /anime/140960。
// 顯示作品資料、兩站評分與正版平台，也可以在這裡回報資料錯誤。
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import CoverImage from '../../components/CoverImage.vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import PlatformButtons from '../../components/PlatformButtons.vue'
import ReportModal from '../../components/ReportModal.vue'
import WatchlistButton from '../../components/WatchlistButton.vue'
import { useApiData } from '../../composables/useApiData.js'
import { usePageTitle } from '../../composables/usePageTitle.js'
import { useRouteWatch } from '../../composables/useRouteWatch.js'
import { getJson } from '../../services/apiClient.js'
import { getSeasonLabel } from '../../utils/seasonHelper.js'
import {
  formatNumber,
  formatPartialDate,
  formatTaiwanTime,
  getFormatLabel,
  getGenreLabel,
  getSourceLabel,
  getStatusLabel,
} from '../../utils/textHelper.js'

const route = useRoute()
const reportModal = ref(null)

const {
  data: anime,
  isLoading,
  errorMessage,
  errorStatus,
  load,
} = useApiData(() => getJson(`/api/anime/${encodeURIComponent(route.params.id)}`))

usePageTitle(() => anime.value?.title ?? '動畫資料')

// 400 是編號格式不對，404 是沒有這部動畫，兩種情況重試都沒有用。
const isNotFound = computed(() => [400, 404].includes(errorStatus.value))

// 把要顯示的資料整理成「名稱＋內容」，沒有內容的項目自動隱藏。
const infoItems = computed(() => {
  const item = anime.value
  if (!item) {
    return []
  }

  return [
    { label: '類型', value: getFormatLabel(item.format) },
    { label: '狀態', value: getStatusLabel(item.status) },
    { label: '季度', value: item.season && getSeasonLabel(item.seasonYear, item.season) },
    { label: '開播日期', value: formatPartialDate(item.startDate) },
    { label: '集數', value: item.episodes && `${item.episodes} 集` },
    { label: '片長', value: item.duration && `${item.duration} 分鐘` },
    { label: '原作', value: getSourceLabel(item.source) },
    { label: '製作公司', value: item.studios.join('、') },
    {
      label: '日本下次播出',
      // airingAt 的單位是秒，JavaScript 使用毫秒，所以要乘以 1000。
      value:
        item.nextEpisode &&
        `第 ${item.nextEpisode.episode} 集，台灣時間 ${formatTaiwanTime(item.nextEpisode.airingAt * 1000)}`,
    },
  ].filter((info) => info.value)
})

useRouteWatch(() => route.params.id, load)
</script>

<template>
  <LoadingSpinner v-if="isLoading" />

  <section v-else-if="isNotFound" class="season-band py-5">
    <h1 class="page-title">找不到這部動畫</h1>
    <p>網址可能有誤，試試用名稱搜尋。</p>
    <RouterLink class="btn btn-primary" to="/search">搜尋動畫</RouterLink>
  </section>

  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />

  <!-- 顏色跟著作品播出的季節 -->
  <article v-else-if="anime" :data-season="anime.season ?? 'NONE'">
    <div class="detail">
      <CoverImage class="detail-cover" :src="anime.coverImage" :alt="`${anime.title}封面`" eager />

      <header class="detail-header season-band">
        <h1 class="page-title text-break mb-1">{{ anime.title }}</h1>
        <p v-if="anime.titleNative !== anime.title" class="mb-0" lang="ja">
          {{ anime.titleNative }}
        </p>
        <p v-if="anime.titleEnglish" class="mb-0" lang="en">
          {{ anime.titleEnglish }}
        </p>

        <!-- 兩站的評分方式不同，所以各自標明來源與滿分，不合併計算 -->
        <div class="d-flex flex-wrap gap-4 my-3">
          <div>
            <a :href="anime.ratings.anilist.url" target="_blank" rel="noopener noreferrer"
              >AniList</a
            >
            <p class="mb-0">
              <template v-if="anime.ratings.anilist.score">
                <strong class="rating-score">{{ anime.ratings.anilist.score }}</strong>／100
              </template>
              <template v-else>尚無評分</template>
            </p>
            <p class="small mb-0">{{ formatNumber(anime.popularity) }} 人收藏</p>
          </div>
          <div v-if="anime.ratings.bangumi">
            <a :href="anime.ratings.bangumi.url" target="_blank" rel="noopener noreferrer"
              >Bangumi</a
            >
            <p class="mb-0">
              <template v-if="anime.ratings.bangumi.score">
                <strong class="rating-score">{{ anime.ratings.bangumi.score }}</strong>／10
              </template>
              <template v-else>尚無評分</template>
            </p>
            <p class="small mb-0">{{ formatNumber(anime.ratings.bangumi.ratingCount) }} 人評分</p>
          </div>
        </div>

        <WatchlistButton class="detail-watchlist" :anime="anime" />
      </header>

      <div class="detail-body">
        <section class="mb-5">
          <h2 class="h4 mb-3">在哪裡看</h2>
          <PlatformButtons
            :links="anime.links"
            :streaming-status="anime.streamingStatus"
            @report="(platformId) => reportModal.open(platformId)"
          />
        </section>

        <section class="mb-5">
          <h2 class="h4">簡介</h2>
          <p class="synopsis">{{ anime.synopsis || '目前沒有簡介。' }}</p>
        </section>

        <section class="mb-5">
          <h2 class="h4">作品資料</h2>
          <dl class="row mb-2">
            <template v-for="info in infoItems" :key="info.label">
              <dt class="col-4 col-lg-3 fw-normal text-body-secondary">{{ info.label }}</dt>
              <dd class="col-8 col-lg-9">{{ info.value }}</dd>
            </template>
          </dl>
          <ul v-if="anime.genres.length > 0" class="list-inline mb-0">
            <li v-for="genre in anime.genres" :key="genre" class="list-inline-item">
              <span class="badge border text-body fw-normal">{{ getGenreLabel(genre) }}</span>
            </li>
          </ul>
        </section>

        <button class="btn btn-outline-primary" type="button" @click="reportModal.open()">
          回報資料錯誤
        </button>
      </div>
    </div>

    <!-- 表單要放在 row 外面，否則會被加上欄位間距而偏移 -->
    <ReportModal
      ref="reportModal"
      :anilist-id="anime.anilistId"
      :anime-title="anime.title"
      :links="anime.links"
    />
  </article>
</template>

<style scoped>
/* 封面跨越上下兩列，所以會從標題色塊往下延伸到內容區。 */
.detail {
  display: grid;
  grid-template-areas:
    'cover header'
    'body body';
  grid-template-columns: 36% minmax(0, 1fr);
  column-gap: 1rem;
}

.detail-cover {
  position: relative;
  z-index: 1;
  grid-area: cover;
  align-self: start;
}

.detail-header {
  grid-area: header;
}

.detail-header a:not(.btn) {
  color: var(--season-color);
  font-weight: 700;
}

.detail-watchlist {
  max-width: 16rem;
}

.detail-body {
  grid-area: body;
  padding-top: 1.5rem;
}

.rating-score {
  font-family: var(--site-number-font);
  font-size: 2.25rem;
  font-weight: 900;
}

/* pre-line 會保留簡介原本的換行。 */
.synopsis {
  max-width: 42em;
  line-height: 1.8;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

@media (min-width: 768px) {
  .detail {
    grid-template-areas:
      'cover header'
      'cover body';
    grid-template-rows: auto 1fr;
    grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
    column-gap: 2rem;
  }

  .detail-cover {
    margin-top: 1rem;
  }

  .detail-header {
    padding-block: 2rem;
  }
}
</style>
