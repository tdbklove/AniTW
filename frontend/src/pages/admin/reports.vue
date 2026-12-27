<script setup>
// 訪客回報處理，網址是 /admin/reports。相同問題會合併成一筆，次數多的排前面。
// 訪客建議的內容只供參考，要站長查證並儲存後才會生效。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ActionMessage from '../../components/ActionMessage.vue'
import AnimeSummary from '../../components/AnimeSummary.vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAdminAction } from '../../composables/useAdminAction.js'
import { useApiData } from '../../composables/useApiData.js'
import { useRouteWatch } from '../../composables/useRouteWatch.js'
import { adminApi } from '../../services/adminApi.js'
import { infoFieldLabels, reportTypeLabels } from '../../utils/adminHelper.js'
import { formatTaiwanTime, regionLabels } from '../../utils/textHelper.js'

const statusOptions = [
  { value: 'open', label: '未處理' },
  { value: 'resolved', label: '已處理' },
  { value: 'dismissed', label: '不需處理' },
]

const route = useRoute()
const activeStatus = computed(
  () => statusOptions.find((option) => option.value === route.query.status)?.value ?? 'open',
)
const { data, isLoading, errorMessage, load } = useApiData(() =>
  adminApi.get('/reports', { status: activeStatus.value }),
)
const action = useAdminAction()

/** 同一問題最多存 20 筆，所以到 20 筆時顯示「20+」。 */
function getCountLabel(group) {
  const count = group.reportIds.length
  return activeStatus.value === 'open' && count >= 20 ? '20+' : count
}

/** 把建議內容轉成中文，例如 TW,HK 變成「台灣、香港」。 */
function getSuggestionLabel(group, value) {
  if (group.reportType === 'info') {
    return infoFieldLabels[value]
  }
  if (group.reportType === 'region') {
    return value
      .split(',')
      .map((code) => regionLabels[code])
      .join('、')
  }
  return value
}

/** 前往編輯頁的網址；有建議 ID 時一起帶過去。 */
function getEditLocation(group, suggestedId) {
  return {
    path: '/admin/anime',
    query: {
      id: group.anilistId,
      platformId: group.platformId ?? undefined,
      suggestedId,
    },
  }
}

async function updateStatus(group, status, successText) {
  const isSuccess = await action.run(
    () => adminApi.put('/reports/status', { ids: group.reportIds, status }),
    successText,
  )
  if (isSuccess) {
    data.value.items = data.value.items.filter((item) => item.key !== group.key)
  }
}

useRouteWatch(() => activeStatus.value, load)
</script>

<template>
  <h1 class="h2 mb-3">訪客回報</h1>

  <ul class="nav nav-tabs mb-3">
    <li v-for="option in statusOptions" :key="option.value" class="nav-item">
      <RouterLink
        class="nav-link"
        :class="{ active: option.value === activeStatus }"
        :to="{ query: { status: option.value } }"
      >
        {{ option.label }}
      </RouterLink>
    </li>
  </ul>

  <ActionMessage :success="action.successMessage.value" :error="action.errorMessage.value" />
  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />

  <table v-else-if="data?.items.length" class="table stack-table align-middle">
    <thead>
      <tr>
        <th scope="col">動畫</th>
        <th scope="col">問題</th>
        <th scope="col">訪客建議</th>
        <th scope="col">次數</th>
        <th scope="col">處理</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="group in data.items" :key="group.key">
        <td><AnimeSummary :anime="group" /></td>
        <td data-label="問題">
          {{ reportTypeLabels[group.reportType] }}
          <span v-if="group.platformName" class="d-block small text-body-secondary">
            {{ group.platformName }}
          </span>
        </td>
        <td data-label="訪客建議">
          <template v-if="group.suggestions.length > 0">
            <div v-for="suggestion in group.suggestions" :key="suggestion.value" class="text-break">
              {{ getSuggestionLabel(group, suggestion.value) }}（{{ suggestion.count }} 次）
              <RouterLink
                v-if="group.reportType === 'wrong_id'"
                class="d-inline-block py-1"
                :to="getEditLocation(group, suggestion.value)"
                >帶入編輯</RouterLink
              >
            </div>
          </template>
          <span v-else class="text-body-secondary">沒有</span>
        </td>
        <td data-label="次數">
          <strong>{{ getCountLabel(group) }}</strong>
          <span class="d-block small text-body-secondary">
            最近 {{ formatTaiwanTime(group.latestAt) }}
          </span>
        </td>
        <td>
          <div class="d-flex flex-wrap gap-2">
            <template v-if="activeStatus === 'open'">
              <RouterLink class="btn btn-sm btn-primary" :to="getEditLocation(group)">
                前往修正
              </RouterLink>
              <button
                class="btn btn-sm btn-outline-primary"
                type="button"
                :disabled="action.isSaving.value"
                @click="updateStatus(group, 'resolved', '已標為已處理')"
              >
                已處理
              </button>
              <button
                class="btn btn-sm btn-outline-primary"
                type="button"
                :disabled="action.isSaving.value"
                @click="updateStatus(group, 'dismissed', '已標為不需處理')"
              >
                不需處理
              </button>
            </template>
            <button
              v-else
              class="btn btn-sm btn-outline-primary"
              type="button"
              :disabled="action.isSaving.value"
              @click="updateStatus(group, 'open', '已改回未處理')"
            >
              改回未處理
            </button>
          </div>
        </td>
      </tr>
    </tbody>
  </table>
  <p v-else-if="data" class="alert alert-light border">
    {{ activeStatus === 'open' ? '沒有需要處理的回報。' : '這裡還沒有紀錄。' }}
  </p>
</template>
