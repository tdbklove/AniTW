<script setup>
// 平台規則，網址是 /admin/platforms。
// 平台改網址格式時，在這裡改一次範本，全站的連結就會一起更新。
import { computed, onMounted, reactive, ref } from 'vue'
import ActionMessage from '../../components/ActionMessage.vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAdminAction } from '../../composables/useAdminAction.js'
import { useApiData } from '../../composables/useApiData.js'
import { adminApi } from '../../services/adminApi.js'
import { regionLabels } from '../../utils/textHelper.js'
import { buildWatchUrl } from '../../utils/urlHelper.js'

const colorOptions = {
  primary: '藍色',
  secondary: '灰色',
  success: '綠色',
  danger: '紅色',
  warning: '黃色',
  info: '淺藍色',
  dark: '黑色',
}

const { data, isLoading, errorMessage, load } = useApiData(() => adminApi.get('/platforms'))
const action = useAdminAction()

// 正在編輯的平台編號、'new'（新增）或 null（沒有）。
const editingId = ref(null)
const form = reactive({})
const testInput = reactive({ externalId: '12345', keyword: '間諜家家酒' })

// 使用和前台相同的拼接規則，測試結果才會準確。
const testWatchUrl = computed(() =>
  buildWatchUrl({ externalId: testInput.externalId, watchUrlTemplate: form.watchUrlTemplate }),
)
const testSearchUrl = computed(() =>
  buildWatchUrl({ animeTitle: testInput.keyword, searchUrlTemplate: form.searchUrlTemplate }),
)

/** 只有 http 或 https 才顯示成可以點的連結。 */
function isWebUrl(url) {
  return /^https?:\/\//i.test(url ?? '')
}

function startEditing(platform) {
  action.successMessage.value = ''
  action.errorMessage.value = ''
  editingId.value = platform?.id ?? 'new'
  Object.assign(form, {
    name: platform?.name ?? '',
    shortCode: platform?.shortCode ?? '',
    color: platform?.color ?? 'primary',
    defaultRegions: [...(platform?.defaultRegions ?? [])],
    watchUrlTemplate: platform?.watchUrlTemplate ?? '',
    idHint: platform?.idHint ?? '',
    searchUrlTemplate: platform?.searchUrlTemplate ?? '',
    noticeUrl: platform?.noticeUrl ?? '',
    noticeNote: platform?.noticeNote ?? '',
    sortOrder: platform?.sortOrder ?? 100,
    isActive: platform?.isActive ?? true,
  })
}

async function save() {
  const isSuccess = await action.run(
    () =>
      editingId.value === 'new'
        ? adminApi.post('/platforms', form)
        : adminApi.put(`/platforms/${editingId.value}`, form),
    `已儲存「${form.name}」`,
  )
  if (isSuccess) {
    editingId.value = null
    load()
  }
}

onMounted(load)
</script>

<template>
  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <h1 class="h2 mb-0">平台規則</h1>
    <button
      v-if="editingId === null"
      class="btn btn-primary"
      type="button"
      @click="startEditing(null)"
    >
      新增平台
    </button>
  </div>
  <!-- 編輯時的錯誤顯示在表單的儲存按鈕旁 -->
  <ActionMessage v-if="editingId === null" :success="action.successMessage.value" />

  <form v-if="editingId !== null" class="row g-3" @submit.prevent="save">
    <h2 class="h4">{{ editingId === 'new' ? '新增平台' : `編輯 ${form.name}` }}</h2>

    <div class="col-12 col-md-6">
      <label class="form-label" for="platform-name">平台名稱</label>
      <input
        id="platform-name"
        v-model="form.name"
        class="form-control"
        type="text"
        maxlength="50"
        required
      />
    </div>
    <div class="col-12 col-md-6">
      <label class="form-label" for="platform-code">平台代碼</label>
      <input
        id="platform-code"
        v-model="form.shortCode"
        class="form-control"
        type="text"
        pattern="[a-z0-9_]{2,30}"
        title="小寫英文、數字和 _，長度 2 到 30"
        required
        :disabled="editingId !== 'new'"
      />
      <div class="form-text">匯入資料時用來辨認平台，建立後不能修改。</div>
    </div>

    <div class="col-12">
      <label class="form-label" for="platform-watch">觀看網址範本</label>
      <input
        id="platform-watch"
        v-model="form.watchUrlTemplate"
        class="form-control"
        type="text"
        placeholder="https://example.com/watch/{id}"
      />
      <div class="form-text">把網址裡的動畫 ID 換成 {id}。</div>
    </div>
    <div class="col-12">
      <label class="form-label" for="platform-search">搜尋網址範本</label>
      <input
        id="platform-search"
        v-model="form.searchUrlTemplate"
        class="form-control"
        type="text"
        placeholder="https://example.com/search?q={keyword}"
      />
      <div class="form-text">沒有動畫 ID 時使用，把搜尋文字換成 {keyword}。</div>
    </div>

    <fieldset class="col-12 border rounded p-3">
      <legend class="fs-6 fw-bold">測試網址</legend>
      <div class="row g-3">
        <div class="col-12 col-md-6">
          <label class="form-label" for="test-id">測試 ID</label>
          <input id="test-id" v-model="testInput.externalId" class="form-control" type="text" />
          <a
            v-if="isWebUrl(testWatchUrl)"
            class="d-inline-block small text-break py-2"
            :href="testWatchUrl"
            target="_blank"
            rel="noopener noreferrer"
            >{{ testWatchUrl }}</a
          >
        </div>
        <div class="col-12 col-md-6">
          <label class="form-label" for="test-keyword">測試搜尋文字</label>
          <input id="test-keyword" v-model="testInput.keyword" class="form-control" type="text" />
          <a
            v-if="isWebUrl(testSearchUrl)"
            class="d-inline-block small text-break py-2"
            :href="testSearchUrl"
            target="_blank"
            rel="noopener noreferrer"
            >{{ testSearchUrl }}</a
          >
        </div>
      </div>
    </fieldset>

    <div class="col-12">
      <label class="form-label" for="platform-hint">ID 填寫提示</label>
      <input
        id="platform-hint"
        v-model="form.idHint"
        class="form-control"
        type="text"
        maxlength="300"
      />
    </div>
    <div class="col-12 col-md-6">
      <label class="form-label" for="platform-notice-url">下架公告網址</label>
      <input
        id="platform-notice-url"
        v-model="form.noticeUrl"
        class="form-control"
        type="url"
        placeholder="https://"
      />
    </div>
    <div class="col-12 col-md-6">
      <label class="form-label" for="platform-notice-note">公告備註</label>
      <input
        id="platform-notice-note"
        v-model="form.noticeNote"
        class="form-control"
        type="text"
        maxlength="300"
        placeholder="例：每月月底在 FB 公布"
      />
    </div>

    <div class="col-6 col-md-3">
      <label class="form-label" for="platform-color">標示顏色</label>
      <select id="platform-color" v-model="form.color" class="form-select">
        <option v-for="(label, color) in colorOptions" :key="color" :value="color">
          {{ label }}
        </option>
      </select>
    </div>
    <div class="col-6 col-md-3">
      <label class="form-label" for="platform-order">排序</label>
      <input
        id="platform-order"
        v-model.number="form.sortOrder"
        class="form-control"
        type="number"
        required
      />
      <div class="form-text">數字越小越前面。</div>
    </div>
    <fieldset class="col-12 col-md-6">
      <legend class="form-label fs-6">常見地區（新增連結時預先勾選）</legend>
      <div v-for="(label, code) in regionLabels" :key="code" class="form-check form-check-inline">
        <input
          :id="`platform-region-${code}`"
          v-model="form.defaultRegions"
          class="form-check-input"
          type="checkbox"
          :value="code"
        />
        <label class="form-check-label py-2" :for="`platform-region-${code}`">{{ label }}</label>
      </div>
    </fieldset>

    <div class="col-12">
      <div class="form-check form-switch">
        <input
          id="platform-active"
          v-model="form.isActive"
          class="form-check-input"
          type="checkbox"
          role="switch"
        />
        <label class="form-check-label" for="platform-active">
          啟用（關閉後，前台不會顯示這個平台的所有連結）
        </label>
      </div>
    </div>

    <div class="col-12">
      <ActionMessage :error="action.errorMessage.value" />
      <div class="d-flex flex-wrap gap-2">
        <button class="btn btn-primary" type="submit" :disabled="action.isSaving.value">
          {{ action.isSaving.value ? '儲存中…' : '儲存平台' }}
        </button>
        <button class="btn btn-outline-primary" type="button" @click="editingId = null">
          取消
        </button>
      </div>
    </div>
  </form>

  <LoadingSpinner v-else-if="isLoading && !data" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />

  <table v-else-if="data" class="table stack-table align-middle">
    <thead>
      <tr>
        <th scope="col">平台</th>
        <th scope="col">觀看網址範本</th>
        <th scope="col">公告</th>
        <th scope="col">處理</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="platform in data.items" :key="platform.id">
        <td>
          <strong>{{ platform.name }}</strong>
          <span v-if="!platform.isActive" class="badge text-bg-secondary ms-2">已停用</span>
        </td>
        <td data-label="觀看網址範本" class="small text-break">
          {{ platform.watchUrlTemplate || '沒有設定' }}
        </td>
        <td data-label="公告" class="small">
          <a
            v-if="platform.noticeUrl"
            :href="platform.noticeUrl"
            target="_blank"
            rel="noopener noreferrer"
            >打開公告</a
          >
          <span v-else class="text-body-secondary">沒有設定網址</span>
        </td>
        <td>
          <button
            class="btn btn-sm btn-outline-primary"
            type="button"
            @click="startEditing(platform)"
          >
            編輯
          </button>
        </td>
      </tr>
    </tbody>
  </table>
</template>
