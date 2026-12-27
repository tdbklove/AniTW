<script setup>
// 資料錯誤回報表單，由動畫詳情頁使用。
// 使用瀏覽器內建的 <dialog>：自動支援 Esc 關閉與鍵盤焦點，外觀則沿用 Bootstrap 的 modal 樣式。
// 這裡的檢查只是讓訪客立刻知道哪裡填錯，真正的防線在後端 reportService.js。
import { computed, reactive, ref } from 'vue'
import { getJson, postJson } from '../services/apiClient.js'
import { regionLabels } from '../utils/textHelper.js'

const props = defineProps({
  anilistId: { type: Number, required: true },
  animeTitle: { type: String, required: true },
  links: { type: Array, required: true },
})

// needsLinkedPlatform 代表要從「這部動畫已列出的平台」中選擇。
const reportTypes = [
  { value: 'link_broken', label: '連結打不開或連錯作品', needsLinkedPlatform: true },
  { value: 'removed', label: '平台已下架', needsLinkedPlatform: true },
  { value: 'wrong_id', label: '平台 ID 有誤', needsLinkedPlatform: true },
  { value: 'region', label: '觀看地區有誤', needsLinkedPlatform: true },
  { value: 'missing_platform', label: '有平台沒列出' },
  { value: 'info', label: '作品資料有誤' },
]

const infoFields = [
  { value: 'title', label: '標題' },
  { value: 'synopsis', label: '簡介' },
  { value: 'cover', label: '封面' },
  { value: 'air_date', label: '播出時間' },
]

// 必須和後端 validators.js 的規則相同。
const externalIdPattern = /^[A-Za-z0-9_-]{1,64}$/

const dialog = ref(null)
const allPlatforms = ref([])
const isSending = ref(false)
const isSent = ref(false)
const errorMessage = ref('')

const emptyForm = {
  reportType: '',
  platformId: '',
  suggestedExternalId: '',
  suggestedRegions: [],
  infoField: '',
  // 真人看不到這個欄位，有內容就代表是機器人。
  website: '',
}
const form = reactive({ ...emptyForm })

// 沒有列出任何平台時，不顯示「連結打不開」這類選項。
const availableTypes = computed(() =>
  reportTypes.filter((type) => !type.needsLinkedPlatform || props.links.length > 0),
)

// Map 用來去除重複，因為同一平台可能有兩個連結。
const linkedPlatforms = computed(() => [
  ...new Map(
    props.links.map((link) => [link.platformId, { id: link.platformId, name: link.platformName }]),
  ).values(),
])

const platformOptions = computed(() =>
  form.reportType === 'missing_platform' ? allPlatforms.value : linkedPlatforms.value,
)

const needsPlatform = computed(() => form.reportType !== '' && form.reportType !== 'info')
const isIdValid = computed(() => externalIdPattern.test(form.suggestedExternalId))

// 有輸入內容且格式不對，才顯示紅字；一開始空白時不顯示。
// v-model 在中文輸入法組字時不會更新，所以組字途中不會跳出錯誤。
const showIdError = computed(() => form.suggestedExternalId !== '' && !isIdValid.value)

const canSubmit = computed(() => {
  if (isSending.value || !form.reportType) return false
  if (needsPlatform.value && !form.platformId) return false
  if (form.reportType === 'wrong_id') return isIdValid.value
  if (form.reportType === 'region') return form.suggestedRegions.length > 0
  if (form.reportType === 'info') return form.infoField !== ''
  return true
})

/**
 * 打開表單，由動畫詳情頁呼叫。
 * @param {number|null} platformId 從平台旁的「連結有問題」打開時，自動帶入該平台
 */
async function open(platformId = null) {
  Object.assign(form, emptyForm, {
    suggestedRegions: [],
    platformId: platformId ?? '',
    reportType: platformId ? 'link_broken' : '',
  })
  isSent.value = false
  errorMessage.value = ''
  dialog.value.showModal()

  // 平台清單只需要載入一次。
  if (allPlatforms.value.length === 0) {
    try {
      const result = await getJson('/api/platforms')
      allPlatforms.value = result.items
    } catch (error) {
      errorMessage.value = error.message
    }
  }
}

/** 換問題類型時，如果原本的平台不在新的選項裡，就清掉。 */
function handleTypeChange() {
  if (!platformOptions.value.some((platform) => platform.id === form.platformId)) {
    form.platformId = ''
  }
}

/** 只送出目前類型需要的欄位；多送其他欄位會被後端拒絕。 */
function buildRequestBody() {
  const body = { reportType: form.reportType }
  if (needsPlatform.value) body.platformId = form.platformId
  if (form.reportType === 'wrong_id') body.suggestedExternalId = form.suggestedExternalId
  if (form.reportType === 'region') body.suggestedRegions = form.suggestedRegions
  if (form.reportType === 'info') body.infoField = form.infoField
  if (form.website) body.website = form.website
  return body
}

async function submitReport() {
  if (!canSubmit.value) {
    return
  }

  isSending.value = true
  errorMessage.value = ''
  try {
    await postJson(`/api/anime/${props.anilistId}/reports`, buildRequestBody())
    isSent.value = true
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    isSending.value = false
  }
}

// <script setup> 的內容預設不對外開放，這裡讓頁面可以呼叫 open。
defineExpose({ open })
</script>

<template>
  <!-- 點到 dialog 本身代表點在表單外的深色區域，這時關閉表單 -->
  <dialog
    ref="dialog"
    class="report-dialog"
    aria-labelledby="report-title"
    @click.self="dialog.close()"
  >
    <form class="modal-content" @submit.prevent="submitReport">
      <div class="modal-header">
        <h2 id="report-title" class="modal-title h5">回報資料錯誤</h2>
        <button class="btn-close" type="button" aria-label="關閉" @click="dialog.close()"></button>
      </div>

      <div v-if="isSent" class="modal-body" role="status">
        <p class="mb-0">已收到，謝謝你的回報。</p>
      </div>

      <div v-else class="modal-body">
        <p class="text-body-secondary">{{ animeTitle }}</p>

        <div class="mb-3">
          <label class="form-label" for="report-type">哪裡有問題？</label>
          <select
            id="report-type"
            v-model="form.reportType"
            class="form-select"
            @change="handleTypeChange"
          >
            <option value="" disabled>請選擇</option>
            <option v-for="type in availableTypes" :key="type.value" :value="type.value">
              {{ type.label }}
            </option>
          </select>
        </div>

        <div v-if="needsPlatform" class="mb-3">
          <label class="form-label" for="report-platform">平台</label>
          <select id="report-platform" v-model="form.platformId" class="form-select">
            <option value="" disabled>請選擇</option>
            <option v-for="platform in platformOptions" :key="platform.id" :value="platform.id">
              {{ platform.name }}
            </option>
          </select>
        </div>

        <div v-if="form.reportType === 'wrong_id'" class="mb-3">
          <label class="form-label" for="report-id">正確的 ID</label>
          <input
            id="report-id"
            v-model="form.suggestedExternalId"
            class="form-control"
            :class="{ 'is-invalid': showIdError }"
            type="text"
            maxlength="64"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            aria-describedby="report-id-help"
            :aria-invalid="showIdError"
          />
          <div
            id="report-id-help"
            :class="showIdError ? 'invalid-feedback d-block' : 'form-text'"
            aria-live="polite"
          >
            只能輸入英文、數字、- 和 _
          </div>
        </div>

        <fieldset v-if="form.reportType === 'region'" class="mb-3">
          <legend class="form-label fs-6">實際可以觀看的地區</legend>
          <div v-for="(label, code) in regionLabels" :key="code" class="form-check report-check">
            <input
              :id="`report-region-${code}`"
              v-model="form.suggestedRegions"
              class="form-check-input"
              type="checkbox"
              :value="code"
            />
            <label class="form-check-label" :for="`report-region-${code}`">{{ label }}</label>
          </div>
        </fieldset>

        <div v-if="form.reportType === 'info'" class="mb-3">
          <label class="form-label" for="report-info">哪一項有誤？</label>
          <select id="report-info" v-model="form.infoField" class="form-select">
            <option value="" disabled>請選擇</option>
            <option v-for="field in infoFields" :key="field.value" :value="field.value">
              {{ field.label }}
            </option>
          </select>
        </div>

        <!-- 防機器人欄位：移到畫面外，鍵盤與螢幕閱讀器也不會碰到 -->
        <div class="report-trap" aria-hidden="true">
          <label for="report-website">請勿填寫</label>
          <input
            id="report-website"
            v-model="form.website"
            type="text"
            tabindex="-1"
            autocomplete="off"
          />
        </div>

        <div v-if="errorMessage" class="alert alert-danger mb-0" role="alert">
          {{ errorMessage }}
        </div>
      </div>

      <div class="modal-footer">
        <button v-if="isSent" class="btn btn-primary" type="button" @click="dialog.close()">
          關閉
        </button>
        <template v-else>
          <button class="btn btn-outline-primary" type="button" @click="dialog.close()">
            取消
          </button>
          <button class="btn btn-primary" type="submit" :disabled="!canSubmit">
            {{ isSending ? '送出中…' : '送出回報' }}
          </button>
        </template>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.report-dialog {
  width: min(480px, calc(100vw - 2rem));
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: var(--site-ink);
}

.report-dialog::backdrop {
  background: rgb(42 26 62 / 65%);
}

/* Bootstrap 的 modal 樣式需要這些變數，平常由外層的 .modal 提供。 */
.modal-content {
  --bs-modal-padding: 1rem;
  --bs-modal-header-padding: 1rem;
  --bs-modal-header-border-width: 1px;
  --bs-modal-header-border-color: #ddd4e6;
  --bs-modal-footer-gap: 0.5rem;
  --bs-modal-footer-border-width: 1px;
  --bs-modal-footer-border-color: #ddd4e6;
  --bs-modal-title-line-height: 1.5;
}

/* 整列都可以點，手機上比較容易按到。 */
.report-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
}

.report-check .form-check-input {
  margin-top: 0;
}

.report-check .form-check-label {
  flex-grow: 1;
  padding: 0.5rem 0;
}

.report-trap {
  position: absolute;
  left: -9999px;
}

/* 手機改成全螢幕。 */
@media (max-width: 767.98px) {
  .report-dialog {
    width: 100vw;
    max-width: none;
    height: 100dvh;
    max-height: none;
    border-radius: 0;
  }

  .modal-content {
    min-height: 100%;
  }
}
</style>
