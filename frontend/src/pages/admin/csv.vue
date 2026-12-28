<script setup>
// CSV 批次修改，網址是 /admin/csv。
// 流程：下載報表 → 用 Excel 填寫 → 上傳檢查 → 確認差異 → 一次套用。
import { computed, reactive, ref, watch } from 'vue'
import ActionMessage from '../../components/ActionMessage.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAdminAction } from '../../composables/useAdminAction.js'
import { adminApi, downloadCsv } from '../../services/adminApi.js'
import { issueLabels } from '../../utils/adminHelper.js'
import { getCurrentSeason, getYearOptions, seasonOptions } from '../../utils/seasonHelper.js'

const MAX_FILE_BYTES = 2 * 1024 * 1024
// 一次顯示幾千列會讓畫面變慢，所以只列出前 100 筆，實際檢查與套用仍是整份檔案。
const MAX_SHOWN = 100

const typeOptions = {
  anime: '動畫資料（標題、別名、簡介）',
  links: '平台連結（平台 ID、台灣可看、下架時間）',
}
const currentSeason = getCurrentSeason()
const yearOptions = getYearOptions()

// ---------- 下載 ----------
const downloadAction = useAdminAction()
const downloadForm = reactive({
  type: 'anime',
  scope: 'season',
  year: currentSeason.year,
  season: currentSeason.season,
  pages: 1,
  issue: 'any',
})

function handleDownload() {
  const { type, ...query } = downloadForm
  downloadAction.run(() => downloadCsv(type, query), '已下載報表')
}

// 歷年人氣沒有「前 200 部」，換範圍時回到第一個選項，避免選單變成空白。
watch(
  () => downloadForm.scope,
  () => {
    downloadForm.pages = 1
  },
)

// ---------- 上傳 ----------
const checkAction = useAdminAction()
const importAction = useAdminAction()
const uploadType = ref('anime')
const fileInput = ref(null)
const selectedFile = ref(null)
const preview = ref(null)
// 檢查過的檔案內容。套用時送出同一份，避免檢查後檔案又被 Excel 改過。
let checkedContent = null

const changeCount = computed(() =>
  preview.value ? preview.value.summary.create + preview.value.summary.update : 0,
)

function clearPreview() {
  preview.value = null
  checkedContent = null
  checkAction.errorMessage.value = ''
  importAction.errorMessage.value = ''
  importAction.successMessage.value = ''
}

function handleFileChange(event) {
  clearPreview()
  selectedFile.value = event.target.files[0] ?? null
}

/** 上傳檢查，不會寫入資料。 */
function checkFile() {
  clearPreview()
  return checkAction.run(async () => {
    if (!/\.csv$/i.test(selectedFile.value.name)) {
      throw new Error('只能上傳 .csv 檔案；Excel 檔請先另存為「CSV UTF-8（逗號分隔）」')
    }
    if (selectedFile.value.size > MAX_FILE_BYTES) {
      throw new Error('檔案超過 2 MB，請分成多個檔案上傳')
    }

    const content = await selectedFile.value.arrayBuffer().catch(() => {
      throw new Error('檔案選好後又被修改過，請重新選擇檔案')
    })
    preview.value = await adminApi.uploadCsv(`/csv/${uploadType.value}/preview`, content)
    checkedContent = content
  }, '')
}

/** 確認差異後，一次套用所有修改。 */
async function applyFile() {
  const count = changeCount.value
  const isSuccess = await importAction.run(async () => {
    await adminApi.uploadCsv(`/csv/${uploadType.value}/import`, checkedContent)
  }, `已更新 ${count} 筆資料，更新前的資料庫也備份好了`)

  // 不論成功或失敗，這次的預覽都不能再使用；失敗時要重新檢查才知道原因。
  preview.value = null
  checkedContent = null
  if (isSuccess) {
    selectedFile.value = null
    fileInput.value.value = ''
  }
}

// 換報表類型後，原本的檢查結果就不適用了。
watch(uploadType, clearPreview)
</script>

<template>
  <h1 class="page-title mb-3">CSV 批次修改</h1>
  <p class="d-md-none alert alert-light">手機可以下載和上傳，填寫建議使用電腦。</p>

  <section class="mb-5">
    <h2 class="h4 mb-3">下載報表</h2>
    <form class="row g-3" @submit.prevent="handleDownload">
      <div class="col-12 col-md-6">
        <label class="form-label" for="download-type">報表</label>
        <select id="download-type" v-model="downloadForm.type" class="form-select">
          <option v-for="(label, type) in typeOptions" :key="type" :value="type">
            {{ label }}
          </option>
        </select>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="download-scope">範圍</label>
        <select id="download-scope" v-model="downloadForm.scope" class="form-select">
          <option value="season">單一季度</option>
          <option value="popular">歷年人氣</option>
          <option value="maintained">編輯過的動畫</option>
        </select>
      </div>

      <template v-if="downloadForm.scope === 'season'">
        <div class="col-6 col-md-3">
          <label class="form-label" for="download-year">年份</label>
          <select id="download-year" v-model="downloadForm.year" class="form-select">
            <option v-for="year in yearOptions" :key="year" :value="year">{{ year }}</option>
          </select>
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label" for="download-season">季度</label>
          <select id="download-season" v-model="downloadForm.season" class="form-select">
            <option v-for="option in seasonOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
      </template>
      <div v-if="downloadForm.scope !== 'maintained'" class="col-6 col-md-3">
        <label class="form-label" for="download-pages">數量</label>
        <select id="download-pages" v-model="downloadForm.pages" class="form-select">
          <option :value="1">人氣前 50 部</option>
          <option :value="2">人氣前 100 部</option>
          <option v-if="downloadForm.scope === 'season'" :value="4">人氣前 200 部</option>
        </select>
      </div>
      <div class="col-6 col-md-3">
        <label class="form-label" for="download-issue">內容</label>
        <select id="download-issue" v-model="downloadForm.issue" class="form-select">
          <option value="any">有待補問題的</option>
          <option value="all">全部動畫</option>
          <option v-for="(label, issue) in issueLabels" :key="issue" :value="issue">
            {{ label }}
          </option>
        </select>
      </div>

      <div class="col-12">
        <ActionMessage
          :success="downloadAction.successMessage.value"
          :error="downloadAction.errorMessage.value"
        />
        <button class="btn btn-primary" type="submit" :disabled="downloadAction.isSaving.value">
          {{ downloadAction.isSaving.value ? '準備中…' : '下載 CSV' }}
        </button>
      </div>
    </form>

    <details class="mt-3">
      <summary class="py-2">怎麼填寫？</summary>
      <ul class="mb-0">
        <li>空白代表不修改；要清掉原本的內容，請填 [清空]。</li>
        <li>標題有「（勿改）」的欄位只用來辨識，請不要修改。</li>
        <li>刪掉某一列不會刪除資料。要下架請把「上架中」改成「否」。</li>
        <li>要替動畫新增第二個平台，請複製那一列，並清空「連結編號」。</li>
        <li>多個新別名用 | 分開。下架時間填台灣時間，例如 2026-12-31 23:59。</li>
        <li>存檔時請選「CSV UTF-8（逗號分隔）」，中文才不會變成亂碼。</li>
        <li>很長的數字 ID 要先把儲存格格式改成「文字」，Excel 才不會改掉數字。</li>
      </ul>
    </details>
  </section>

  <section>
    <h2 class="h4 mb-3">上傳修改</h2>
    <form class="row g-3" @submit.prevent="checkFile">
      <div class="col-12 col-md-6">
        <label class="form-label" for="upload-type">報表</label>
        <select id="upload-type" v-model="uploadType" class="form-select">
          <option v-for="(label, type) in typeOptions" :key="type" :value="type">
            {{ label }}
          </option>
        </select>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="upload-file">CSV 檔案（最大 2 MB、2,000 列）</label>
        <input
          id="upload-file"
          ref="fileInput"
          class="form-control"
          type="file"
          accept=".csv,text/csv"
          @change="handleFileChange"
        />
      </div>
      <div class="col-12">
        <button
          class="btn btn-primary"
          type="submit"
          :disabled="!selectedFile || checkAction.isSaving.value || importAction.isSaving.value"
        >
          檢查檔案
        </button>
        <span class="form-text ms-2">檢查時不會修改資料。</span>
      </div>
    </form>

    <div class="mt-3">
      <ActionMessage :error="checkAction.errorMessage.value" />
      <ActionMessage
        :success="importAction.successMessage.value"
        :error="importAction.errorMessage.value"
      />
      <LoadingSpinner v-if="checkAction.isSaving.value" />
    </div>

    <template v-if="preview">
      <!-- 有錯誤：列出要修正的地方，不能套用 -->
      <template v-if="preview.errors.length > 0">
        <p class="alert alert-danger">
          有 {{ preview.errors.length }} 個問題，修正後再重新上傳。目前沒有修改任何資料。
        </p>
        <ul class="list-group mb-3">
          <li
            v-for="(error, index) in preview.errors.slice(0, MAX_SHOWN)"
            :key="index"
            class="list-group-item text-break"
          >
            <strong
              >第 {{ error.rowNumber }} 列{{ error.column ? `，${error.column}` : '' }}：</strong
            >{{ error.message }}
          </li>
        </ul>
        <p v-if="preview.errors.length > MAX_SHOWN">只顯示前 {{ MAX_SHOWN }} 個問題。</p>
      </template>

      <!-- 沒有錯誤：顯示差異，確認後才套用 -->
      <template v-else>
        <p role="status">
          檢查通過：新增 {{ preview.summary.create }} 筆、修改
          {{ preview.summary.update }} 筆、沒有改變 {{ preview.summary.unchanged }} 筆。
        </p>
        <template v-if="changeCount > 0">
          <table class="table stack-table">
            <thead>
              <tr>
                <th scope="col">列</th>
                <th scope="col">動畫</th>
                <th scope="col">原本 → 改成</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in preview.items.slice(0, MAX_SHOWN)" :key="item.rowNumber">
                <td data-label="列">{{ item.rowNumber }}</td>
                <td data-label="動畫">
                  <strong>{{ item.title }}</strong>
                  <span v-if="item.platformName" class="d-block small text-body-secondary">
                    {{ item.platformName }}
                  </span>
                  <span v-if="item.action === 'create'" class="badge text-bg-success">新增</span>
                </td>
                <td data-label="原本 → 改成">
                  <div v-for="change in item.changes" :key="change.column" class="mb-1 text-break">
                    <span class="text-body-secondary">{{ change.column }}：</span>
                    <del v-if="change.before">{{ change.before }}</del>
                    <span v-else class="text-body-secondary">（空白）</span>
                    →
                    <strong v-if="change.after">{{ change.after }}</strong>
                    <span v-else class="text-body-secondary">（清空）</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="preview.items.length > MAX_SHOWN">
            只顯示前 {{ MAX_SHOWN }} 筆，套用時會更新全部 {{ changeCount }} 筆。
          </p>
          <button
            class="btn btn-primary"
            type="button"
            :disabled="importAction.isSaving.value"
            @click="applyFile"
          >
            {{ importAction.isSaving.value ? '套用中…' : `套用 ${changeCount} 筆修改` }}
          </button>
        </template>
      </template>
    </template>
  </section>
</template>

<style scoped>
/* 簡介可能很長，保留換行並限制高度，避免一列就占滿畫面。 */
del,
td strong {
  display: inline-block;
  max-width: 100%;
  max-height: 8rem;
  overflow-y: auto;
  vertical-align: top;
  white-space: pre-wrap;
}
</style>
