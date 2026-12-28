<script setup>
// 待補清單，網址是 /admin/todo。程式自動找出缺資料的動畫，補完後問題會自動消失。
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ActionMessage from '../../components/ActionMessage.vue'
import AnimeSummary from '../../components/AnimeSummary.vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAdminAction } from '../../composables/useAdminAction.js'
import { useApiData } from '../../composables/useApiData.js'
import { useRouteWatch } from '../../composables/useRouteWatch.js'
import { adminApi, downloadCsv } from '../../services/adminApi.js'
import { issueLabels } from '../../utils/adminHelper.js'
import { getCurrentSeason, getYearOptions, seasonOptions } from '../../utils/seasonHelper.js'

const route = useRoute()
const router = useRouter()
const currentSeason = getCurrentSeason()
const yearOptions = getYearOptions()
// 後端每頁檢查 50 部，這裡用來顯示目前是第幾名到第幾名。
const PAGE_SIZE = 50

// 條件與頁碼放在網址，從編輯頁按「上一頁」回來時才能保留。
const filters = computed(() => ({
  scope: route.query.scope === 'popular' ? 'popular' : 'season',
  year: Number(route.query.year) || currentSeason.year,
  season: String(route.query.season ?? currentSeason.season),
  page: Number(route.query.page) || 1,
}))
const activeIssue = computed(() => String(route.query.issue ?? ''))

/** 目前的範圍與頁碼，查詢清單與下載 CSV 共用。歷年人氣不需要年份與季度。 */
function getScopeQuery() {
  const { scope, page } = filters.value
  return scope === 'season' ? filters.value : { scope, page }
}

const { data, isLoading, errorMessage, load } = useApiData(() =>
  adminApi.get('/todo', getScopeQuery()),
)
const items = computed(() => data.value?.items ?? [])
const checkedCount = computed(() => data.value?.checkedCount ?? 0)
const firstRank = computed(() => (filters.value.page - 1) * PAGE_SIZE + 1)
const action = useAdminAction()

const shownItems = computed(() =>
  activeIssue.value
    ? items.value.filter((item) => item.issues.includes(activeIssue.value))
    : items.value,
)

/** 計算某個問題有幾部動畫。 */
function countIssue(issue) {
  return items.value.filter((item) => item.issues.includes(issue)).length
}

/** 更新網址。換年份或季度時要一起把 page 設成 undefined，才會從第 1 頁開始。 */
function updateQuery(changes) {
  router.push({ query: { ...route.query, ...changes } })
}

/**
 * 記錄待確認的連結台灣能不能看。可以看就顯示在前台，不能看就關閉連結。
 * @param {object} item 動畫
 * @param {object} link 待確認的連結
 * @param {boolean} canWatch 台灣能不能看
 */
async function confirmLink(item, link, canWatch) {
  await action.run(
    async () => {
      await adminApi.put(
        `/links/${link.id}`,
        canWatch ? { isTwConfirmed: true } : { isAvailable: false },
      )
      // 在背景更新這一頁，不顯示載入動畫，畫面才不會跳回最上面。
      const query = getScopeQuery()
      const latest = await adminApi.get('/todo', query)
      if (JSON.stringify(query) === JSON.stringify(getScopeQuery())) {
        data.value = latest
      }
    },
    canWatch
      ? `「${item.title}」的 ${link.platformName} 已顯示在前台`
      : `已記錄「${item.title}」的 ${link.platformName} 台灣不能看`,
  )
}

async function confirmNoPlatform(item) {
  const isSuccess = await action.run(
    () => adminApi.put(`/anime/${item.anilistId}/streaming-status`, { noTwPlatform: true }),
    `已標記「${item.title}」台灣無正版，90 天後會提醒複查`,
  )
  if (isSuccess) {
    // 直接從畫面移除已解決的問題，不用重新載入整份清單。
    item.issues = item.issues.filter(
      (issue) => !['missing_platform', 'needs_recheck'].includes(issue),
    )
    data.value.items = items.value.filter((other) => other.issues.length > 0)
  }
}

/** 下載目前這一頁符合篩選的動畫，填完可以到 CSV 頁面上傳。 */
function download(type) {
  action.run(
    () =>
      downloadCsv(type, {
        ...getScopeQuery(),
        issue: activeIssue.value || 'any',
      }),
    '已下載 CSV，填完後到「CSV 批次修改」上傳',
  )
}

useRouteWatch(() => JSON.stringify(filters.value), load)
</script>

<template>
  <h1 class="page-title mb-3">待補清單</h1>

  <ul class="nav nav-pills gap-1 mb-3">
    <li class="nav-item">
      <RouterLink
        class="nav-link"
        :class="{ active: filters.scope === 'season' }"
        :to="{ query: {} }"
      >
        單一季度
      </RouterLink>
    </li>
    <li class="nav-item">
      <RouterLink
        class="nav-link"
        :class="{ active: filters.scope === 'popular' }"
        :to="{ query: { scope: 'popular' } }"
      >
        歷年人氣前 100 部
      </RouterLink>
    </li>
  </ul>

  <div class="row g-3 mb-3">
    <template v-if="filters.scope === 'season'">
      <div class="col-12 col-md-4 col-xl-3">
        <label class="form-label" for="todo-year">年份</label>
        <select
          id="todo-year"
          class="form-select"
          :value="filters.year"
          @change="updateQuery({ year: $event.target.value, page: undefined })"
        >
          <option v-for="year in yearOptions" :key="year" :value="year">{{ year }}</option>
        </select>
      </div>
      <div class="col-12 col-md-4 col-xl-3">
        <label class="form-label" for="todo-season">季度</label>
        <select
          id="todo-season"
          class="form-select"
          :value="filters.season"
          @change="updateQuery({ season: $event.target.value, page: undefined })"
        >
          <option v-for="option in seasonOptions" :key="option.value" :value="option.value">
            {{ option.label }}（{{ option.months }}）
          </option>
        </select>
      </div>
    </template>
    <div class="col-12 col-md-4 col-xl-3">
      <label class="form-label" for="todo-issue">問題</label>
      <select
        id="todo-issue"
        class="form-select"
        :value="activeIssue"
        @change="updateQuery({ issue: $event.target.value || undefined })"
      >
        <option value="">全部問題</option>
        <option v-for="(label, issue) in issueLabels" :key="issue" :value="issue">
          {{ label }}（{{ countIssue(issue) }}）
        </option>
      </select>
    </div>
  </div>

  <p v-if="!isLoading && checkedCount > 0" role="status">
    人氣第 {{ firstRank }}–{{ firstRank + checkedCount - 1 }} 名，已完成
    {{ checkedCount - items.length }}／{{ checkedCount }} 部。
  </p>
  <div v-if="!isLoading && shownItems.length > 0" class="d-flex flex-wrap gap-2 mb-3">
    <button
      class="btn btn-outline-primary btn-sm"
      type="button"
      :disabled="action.isSaving.value"
      @click="download('anime')"
    >
      下載動畫資料 CSV
    </button>
    <button
      class="btn btn-outline-primary btn-sm"
      type="button"
      :disabled="action.isSaving.value"
      @click="download('links')"
    >
      下載平台連結 CSV
    </button>
  </div>
  <ActionMessage :success="action.successMessage.value" :error="action.errorMessage.value" />

  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />
  <table v-else-if="shownItems.length > 0" class="table stack-table align-middle">
    <thead>
      <tr>
        <th scope="col">動畫</th>
        <th scope="col">問題</th>
        <th scope="col">查證</th>
        <th scope="col">處理</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="item in shownItems" :key="item.anilistId">
        <td><AnimeSummary :anime="item" /></td>
        <td data-label="問題">
          <span v-for="issue in item.issues" :key="issue" class="badge text-bg-warning me-1">
            {{ issueLabels[issue] }}
          </span>
        </td>
        <td data-label="查證">
          <div v-for="link in item.unconfirmedLinks" :key="link.id" class="mb-2">
            <a
              class="d-inline-block py-1"
              :href="link.url"
              target="_blank"
              rel="noopener noreferrer"
              >打開 {{ link.platformName }}</a
            >
            <div class="d-flex gap-2">
              <button
                class="btn btn-sm btn-outline-success text-nowrap"
                type="button"
                :disabled="action.isSaving.value"
                @click="confirmLink(item, link, true)"
              >
                台灣可看
              </button>
              <button
                class="btn btn-sm btn-outline-danger text-nowrap"
                type="button"
                :disabled="action.isSaving.value"
                @click="confirmLink(item, link, false)"
              >
                台灣不能看
              </button>
            </div>
          </div>
          <details>
            <summary class="py-2 text-nowrap">到各平台搜尋</summary>
            <a
              v-for="link in item.searchLinks"
              :key="link.platformId"
              class="d-block py-2 small"
              :href="link.url"
              target="_blank"
              rel="noopener noreferrer"
              >{{ link.name }}</a
            >
          </details>
        </td>
        <td>
          <div class="d-flex flex-wrap gap-2">
            <RouterLink
              class="btn btn-sm btn-primary text-nowrap"
              :to="{ path: '/admin/anime', query: { id: item.anilistId } }"
            >
              編輯
            </RouterLink>
            <button
              v-if="
                item.issues.includes('missing_platform') || item.issues.includes('needs_recheck')
              "
              class="btn btn-sm btn-outline-primary"
              type="button"
              :disabled="action.isSaving.value"
              @click="confirmNoPlatform(item)"
            >
              確認台灣無正版
            </button>
          </div>
        </td>
      </tr>
    </tbody>
  </table>
  <p v-else-if="checkedCount === 0" class="alert alert-light">這一頁沒有動畫。</p>
  <p v-else class="alert alert-success">
    {{ activeIssue ? '這一頁的動畫沒有這個問題。' : '這一頁的資料都補齊了。' }}
  </p>

  <!-- AniList 不提供準確的總頁數，所以只顯示上一頁與下一頁 -->
  <nav
    v-if="!isLoading && (filters.page > 1 || data?.hasNextPage)"
    class="d-flex justify-content-center align-items-center gap-3 mt-4"
    aria-label="待補清單分頁"
  >
    <button
      class="btn btn-outline-primary"
      type="button"
      :disabled="filters.page <= 1"
      @click="updateQuery({ page: filters.page - 1 })"
    >
      上一頁
    </button>
    <span>第 {{ filters.page }} 頁</span>
    <button
      class="btn btn-outline-primary"
      type="button"
      :disabled="!data?.hasNextPage"
      @click="updateQuery({ page: filters.page + 1 })"
    >
      下一頁
    </button>
  </nav>
</template>
