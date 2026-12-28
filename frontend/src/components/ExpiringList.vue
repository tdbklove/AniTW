<script setup>
// 下架清單，首頁與下架倒數專區共用。
import CoverImage from './CoverImage.vue'
import ExpiringBadge from './ExpiringBadge.vue'
import { formatTaiwanTime } from '../utils/textHelper.js'

defineProps({
  items: { type: Array, required: true },
})
</script>

<template>
  <ul class="row row-cols-1 row-cols-md-2 g-3 list-unstyled mb-0">
    <li v-for="item in items" :key="item.link.id" class="col">
      <!-- 做成票券的樣子：左邊票根寫剩幾天，右邊是作品資料 -->
      <article class="ticket panel position-relative d-flex h-100">
        <ExpiringBadge class="ticket-stub" :expire-at="item.link.expireAt" />
        <CoverImage class="ticket-cover" :src="item.coverImage" />
        <div class="ticket-text">
          <h3 class="h6 mb-1 text-clamp-2">
            <RouterLink
              class="stretched-link text-reset text-decoration-none"
              :to="`/anime/${item.anilistId}`"
            >
              {{ item.title }}
            </RouterLink>
          </h3>
          <p class="small fw-bold mb-1">{{ item.link.platformName }}</p>
          <p class="small text-body-secondary mb-0">
            {{ formatTaiwanTime(item.link.expireAt) }}
          </p>
          <p v-if="item.link.expireNote" class="small text-body-secondary mb-0">
            {{ item.link.expireNote }}
          </p>
        </div>
      </article>
    </li>
  </ul>
</template>

<style scoped>
.ticket {
  overflow: hidden;
}

.ticket:hover {
  border-color: var(--season-color);
}

/* 票根：右側的虛線代表撕票的位置。 */
.ticket-stub {
  display: flex;
  flex: 0 0 6rem;
  align-items: center;
  justify-content: center;
  border-right: 3px dashed var(--site-surface);
  border-radius: 0;
  padding-inline: 0.25rem;
  font-family: var(--site-number-font);
  font-size: 1.125rem;
  font-weight: 900;
}

.ticket-cover {
  flex: 0 0 76px;
  align-self: flex-start;
  margin: 0.75rem 0 0.75rem 0.75rem;
}

/* min-width: 0 讓長標題可以換行，不會把版面撐寬。 */
.ticket-text {
  flex-grow: 1;
  min-width: 0;
  padding: 0.75rem;
}
</style>
