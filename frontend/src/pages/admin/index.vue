<script setup>
// 後台總覽，網址是 /admin。顯示統計數字，點擊後前往對應的頁面。
import { computed, onMounted } from 'vue'
import ActionMessage from '../../components/ActionMessage.vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAdminAction } from '../../composables/useAdminAction.js'
import { useApiData } from '../../composables/useApiData.js'
import { adminApi, downloadBackup } from '../../services/adminApi.js'
import { formatNumber } from '../../utils/textHelper.js'

const { data, isLoading, errorMessage, load } = useApiData(() => adminApi.get('/overview'))
const backupAction = useAdminAction()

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
  <h1 class="page-title mb-4">後台總覽</h1>
  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />

  <template v-else-if="data">
    <h2 class="h5 mb-3">需要處理</h2>
    <div class="row g-3 mb-4">
      <div v-for="task in tasks" :key="task.to" class="col-12 col-md-4">
        <RouterLink class="task-link" :to="task.to">
          <span>{{ task.label }}</span>
          <strong>{{ task.value }}</strong>
        </RouterLink>
      </div>
    </div>

    <p class="text-body-secondary">
      目前維護過 {{ formatNumber(data.maintainedCount) }} 部動畫，共有
      {{ formatNumber(data.linkCount) }} 個台灣可看的平台連結，另有
      {{ formatNumber(data.unconfirmedCount) }} 個等你確認台灣能不能看。
    </p>

    <h2 class="h5 mt-5 mb-2">備份</h2>
    <p>
      下載你填寫過的標題、別名、簡介、平台連結和平台規則。自動匯入的資料可以重新取得，所以不包含在內。
    </p>
    <ActionMessage
      :success="backupAction.successMessage.value"
      :error="backupAction.errorMessage.value"
    />
    <button
      class="btn btn-outline-primary"
      type="button"
      :disabled="backupAction.isSaving.value"
      @click="backupAction.run(downloadBackup, '已下載備份')"
    >
      匯出 JSON 備份
    </button>
  </template>
</template>

<style scoped>
.task-link {
  display: flex;
  flex-direction: column;
  padding: 1.25rem;
  border: 1px solid var(--site-line);
  border-radius: var(--site-radius);
  background: #fff;
  color: var(--site-ink);
  text-decoration: none;
}

.task-link strong {
  font-family: var(--site-number-font);
  font-size: 2.25rem;
  font-weight: 900;
}

.task-link:hover {
  border-color: var(--site-ink);
  background: var(--season-color);
}
</style>
