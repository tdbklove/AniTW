<script setup>
// 後台總覽，網址是 /admin。顯示統計數字，點擊後前往對應的頁面。
import { computed, onMounted } from 'vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useApiData } from '../../composables/useApiData.js'
import { adminApi } from '../../services/adminApi.js'
import { formatNumber } from '../../utils/textHelper.js'

const { data, isLoading, errorMessage, load } = useApiData(() => adminApi.get('/overview'))

// 需要處理的事情放前面，單純的統計放後面。
const tasks = computed(() => [
  {
    label: '本季待補',
    value: data.value.todo
      ? `${data.value.todo.count}／${data.value.todo.checkedCount} 部`
      : '暫時無法計算',
    to: '/admin/todo',
  },
  { label: '未處理回報', value: `${data.value.openReportCount} 筆`, to: '/admin/reports' },
  { label: '14 天內下架', value: `${data.value.expiringCount} 筆`, to: '/admin/expiring' },
])

onMounted(load)
</script>

<template>
  <h1 class="h2 mb-4">後台總覽</h1>
  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />

  <template v-else-if="data">
    <h2 class="h5 mb-3">需要處理</h2>
    <div class="row g-3 mb-4">
      <div v-for="task in tasks" :key="task.to" class="col-12 col-md-4">
        <RouterLink class="task-link" :to="task.to">
          <span>{{ task.label }}</span>
          <strong class="fs-3">{{ task.value }}</strong>
        </RouterLink>
      </div>
    </div>

    <p class="text-body-secondary">
      目前維護過 {{ formatNumber(data.maintainedCount) }} 部動畫，共有
      {{ formatNumber(data.linkCount) }} 個上架中的平台連結。
    </p>
  </template>
</template>

<style scoped>
.task-link {
  display: flex;
  flex-direction: column;
  padding: 1rem;
  border: 1px solid #ddd4e6;
  border-radius: 6px;
  color: var(--site-ink);
  text-decoration: none;
}

.task-link:hover {
  border-color: var(--site-ink);
  background: var(--site-mist);
}
</style>
