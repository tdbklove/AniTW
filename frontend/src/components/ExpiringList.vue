<script setup>
// 下架清單，首頁與下架倒數專區共用。
import CoverImage from './CoverImage.vue'
import ExpiringBadge from './ExpiringBadge.vue'
import RegionMarks from './RegionMarks.vue'
import { formatTaiwanTime } from '../utils/textHelper.js'

defineProps({
  items: { type: Array, required: true },
})
</script>

<template>
  <ul class="row row-cols-1 row-cols-md-2 g-3 list-unstyled mb-0">
    <li v-for="item in items" :key="item.link.id" class="col">
      <article class="expiring-item position-relative d-flex gap-3 h-100">
        <CoverImage class="expiring-cover" :src="item.coverImage" />
        <div class="min-width-0 flex-grow-1">
          <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
            <ExpiringBadge :expire-at="item.link.expireAt" />
            <span class="small text-body-secondary">
              {{ formatTaiwanTime(item.link.expireAt) }}
            </span>
          </div>
          <h3 class="h6 mb-1 text-clamp-2">
            <RouterLink
              class="stretched-link text-reset text-decoration-none"
              :to="`/anime/${item.anilistId}`"
            >
              {{ item.title }}
            </RouterLink>
          </h3>
          <div class="d-flex flex-wrap align-items-center gap-2 small">
            <span>{{ item.link.platformName }}</span>
            <RegionMarks :regions="item.link.regions" />
          </div>
          <p v-if="item.link.expireNote" class="small text-body-secondary mt-1 mb-0">
            {{ item.link.expireNote }}
          </p>
        </div>
      </article>
    </li>
  </ul>
</template>

<style scoped>
.expiring-item {
  padding: 0.75rem;
  border: 1px solid #ddd4e6;
  border-radius: 6px;
}

.expiring-item:hover {
  border-color: var(--site-ink);
}

.expiring-cover {
  flex: 0 0 72px;
  align-self: flex-start;
}

/* 讓長標題可以換行，不會把版面撐寬。 */
.min-width-0 {
  min-width: 0;
}
</style>
