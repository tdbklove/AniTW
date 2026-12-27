<script setup>
// 正版平台連結，依「台灣可看、僅港澳、地區待確認」分組，由動畫詳情頁使用。
import { computed } from 'vue'
import ExpiringBadge from './ExpiringBadge.vue'
import RegionMarks from './RegionMarks.vue'

const props = defineProps({
  links: { type: Array, required: true },
  streamingStatus: { type: String, required: true },
})

// 點「連結有問題」時通知頁面打開回報表單，並帶上平台編號。
defineEmits(['report'])

const linkGroups = computed(() =>
  [
    {
      title: '台灣可以看',
      links: props.links.filter((link) => link.regions.includes('TW')),
    },
    {
      title: '只有港澳可以看',
      links: props.links.filter((link) => link.regions.length > 0 && !link.regions.includes('TW')),
    },
    {
      title: '地區待確認',
      hint: '平台有收錄這部作品，但還沒確認台港澳能否觀看。',
      links: props.links.filter((link) => link.regions.length === 0),
    },
  ].filter((group) => group.links.length > 0),
)

const emptyMessage = computed(() => {
  if (props.streamingStatus === 'none_confirmed') {
    return '目前台灣沒有已知的正版平台。'
  }
  return props.streamingStatus === 'unknown' ? '台灣的平台資料整理中。' : ''
})
</script>

<template>
  <p v-if="emptyMessage" class="alert alert-light border">{{ emptyMessage }}</p>

  <div v-for="group in linkGroups" :key="group.title" class="mb-4">
    <h3 class="h6 mb-2">{{ group.title }}</h3>
    <p v-if="group.hint" class="small text-body-secondary mb-2">{{ group.hint }}</p>

    <ul class="list-unstyled d-grid gap-2 mb-0">
      <li v-for="link in group.links" :key="link.id" class="platform-item">
        <a class="platform-link" :href="link.url" target="_blank" rel="noopener noreferrer">
          <span class="platform-dot" :class="`bg-${link.color}`" aria-hidden="true"></span>
          <span class="platform-name">
            {{ link.platformName }}
            <small v-if="link.isSearchLink" class="d-block fw-normal">到平台搜尋這部作品</small>
          </span>
          <ExpiringBadge v-if="link.expireAt" :expire-at="link.expireAt" />
          <RegionMarks v-if="link.regions.length > 0" :regions="link.regions" />
          <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i>
          <span class="visually-hidden">（在新分頁開啟）</span>
        </a>

        <div class="platform-meta small text-body-secondary">
          <span v-if="link.accessType">{{ link.accessType }}</span>
          <span v-if="link.note">{{ link.note }}</span>
          <span v-if="link.expireNote">{{ link.expireNote }}</span>
          <button
            class="btn btn-link btn-sm ms-auto text-body-secondary"
            type="button"
            :aria-label="`回報${link.platformName}的連結有問題`"
            @click="$emit('report', link.platformId)"
          >
            連結有問題
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.platform-item {
  border: 1px solid #ddd4e6;
  border-radius: 6px;
}

.platform-link {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 52px;
  padding: 0.625rem 0.875rem;
  border-radius: 5px 5px 0 0;
  color: var(--site-ink);
  text-decoration: none;
}

.platform-link:hover {
  background: var(--site-mist);
}

.platform-dot {
  flex: 0 0 10px;
  height: 10px;
  border-radius: 50%;
}

.platform-name {
  flex-grow: 1;
  min-width: 0;
  font-weight: 700;
}

.platform-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.75rem;
  padding: 0 0.25rem 0 0.875rem;
}

/* 電腦版改成同一列，畫面可以一次看到更多平台。 */
@media (min-width: 992px) {
  .platform-item {
    display: flex;
  }

  .platform-link {
    flex-grow: 1;
  }
}
</style>
