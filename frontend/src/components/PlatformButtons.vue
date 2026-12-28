<script setup>
// 台灣可以看的正版平台連結，由動畫詳情頁使用。待確認的連結不會從後端傳過來。
import { computed } from 'vue'
import ExpiringBadge from './ExpiringBadge.vue'

const props = defineProps({
  links: { type: Array, required: true },
  streamingStatus: { type: String, required: true },
})

// 點「連結有問題」時通知頁面打開回報表單，並帶上平台編號。
defineEmits(['report'])

const emptyMessage = computed(() =>
  props.streamingStatus === 'none_confirmed'
    ? '目前台灣沒有已知的正版平台。'
    : '台灣的平台資料整理中。',
)
</script>

<template>
  <p v-if="links.length === 0" class="alert alert-light">{{ emptyMessage }}</p>

  <ul v-else class="list-unstyled d-grid gap-2 mb-0">
    <li v-for="link in links" :key="link.id" class="platform-item">
      <a class="platform-link" :href="link.url" target="_blank" rel="noopener noreferrer">
        <!-- 顏色由後台設定；-emphasis 是 Bootstrap 為深色背景準備的較亮版本 -->
        <i
          class="platform-icon bi bi-play-circle-fill"
          :class="`text-${link.color}-emphasis`"
          aria-hidden="true"
        ></i>
        <span class="platform-name">
          {{ link.platformName }}
          <small v-if="link.isSearchLink" class="d-block fw-normal">到平台搜尋這部作品</small>
        </span>
        <ExpiringBadge v-if="link.expireAt" :expire-at="link.expireAt" />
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
</template>

<style scoped>
.platform-item {
  border-radius: var(--site-radius);
  background: var(--site-mist);
}

.platform-link {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 60px;
  padding: 0.625rem 0.875rem;
  border-radius: var(--site-radius);
  color: var(--site-text);
  text-decoration: none;
}

/* 滑鼠移過時整塊變亮，表示可以點。 */
.platform-link:hover {
  background: var(--site-line);
}

.platform-icon {
  font-size: 1.75rem;
  line-height: 1;
}

.platform-name {
  flex-grow: 1;
  min-width: 0;
  font-size: 1.0625rem;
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
