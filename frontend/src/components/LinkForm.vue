<script setup>
// 平台連結表單：新增與修改共用。按下儲存時只發出 submit 事件，實際寫入由頁面負責。
import { computed, reactive, ref } from 'vue'
import { accessTypeOptions, toExpireAt, toInputTime } from '../utils/adminHelper.js'
import { regionLabels } from '../utils/textHelper.js'
import { buildWatchUrl, extractExternalId } from '../utils/urlHelper.js'

const props = defineProps({
  // 要修改的連結；新增時不用傳
  link: { type: Object, default: null },
  platforms: { type: Array, required: true },
  animeTitle: { type: String, required: true },
  // 訪客建議的 ID，會先填進表單，但要站長儲存才會生效
  suggestedId: { type: String, default: '' },
  // 新增時預先選好的平台
  defaultPlatformId: { type: Number, default: null },
  isSaving: { type: Boolean, default: false },
})
const emit = defineEmits(['submit', 'cancel'])

const externalIdPattern = /^[A-Za-z0-9_-]{1,64}$/
// 同一頁會有多個表單，欄位的 id 不能重複。
const idPrefix = `link-${props.link?.id ?? 'new'}`

const form = reactive({
  platformId: props.link?.platformId ?? props.defaultPlatformId ?? '',
  externalId: props.suggestedId || (props.link?.externalId ?? ''),
  customUrl: props.link?.customUrl ?? '',
  regions: [...(props.link?.regions ?? [])],
  accessType: props.link?.accessType ?? '',
  note: props.link?.note ?? '',
  expireTime: toInputTime(props.link?.expireAt),
  expireNote: props.link?.expireNote ?? '',
  isAvailable: props.link?.isAvailable ?? true,
})
const idMessage = ref('')

const selectedPlatform = computed(() =>
  props.platforms.find((platform) => platform.id === form.platformId),
)
// 停用的平台不能新增，但修改舊連結時仍要顯示原本的平台。
const platformOptions = computed(() =>
  props.platforms.filter((platform) => platform.isActive || platform.id === props.link?.platformId),
)
const isIdValid = computed(() => form.externalId === '' || externalIdPattern.test(form.externalId))

// 和前台使用同一套規則，所以看到的網址就是訪客會點到的網址。
const previewUrl = computed(() =>
  buildWatchUrl({
    customUrl: form.customUrl.trim(),
    externalId: form.externalId,
    animeTitle: props.animeTitle,
    watchUrlTemplate: selectedPlatform.value?.watchUrlTemplate,
    searchUrlTemplate: selectedPlatform.value?.searchUrlTemplate,
  }),
)
const canPreview = computed(() => /^https?:\/\//i.test(previewUrl.value ?? ''))
const isSearchLink = computed(() => !form.customUrl.trim() && !form.externalId)

/** 新增連結時，依平台預先勾選常見地區；仍要由站長確認。 */
function applyDefaultRegions() {
  if (!props.link) {
    form.regions = [...(selectedPlatform.value?.defaultRegions ?? [])]
  }
}
applyDefaultRegions()

/** 貼上整段網址時，自動取出 ID。 */
function normalizeExternalId() {
  idMessage.value = ''
  form.externalId = form.externalId.trim()
  if (!/^https?:\/\//i.test(form.externalId)) {
    return
  }

  const externalId = extractExternalId(form.externalId, selectedPlatform.value?.watchUrlTemplate)
  if (externalId) {
    form.externalId = externalId
    idMessage.value = '已從網址取出 ID'
  } else {
    idMessage.value = '這個網址不符合平台的規則，請改填到「例外網址」'
  }
}

function handleSubmit() {
  emit('submit', {
    platformId: form.platformId,
    externalId: form.externalId,
    customUrl: form.customUrl,
    regions: form.regions,
    accessType: form.accessType,
    note: form.note,
    expireAt: toExpireAt(form.expireTime),
    expireNote: form.expireNote,
    isAvailable: form.isAvailable,
  })
}
</script>

<template>
  <form class="row g-3" @submit.prevent="handleSubmit">
    <div class="col-12 col-md-6">
      <label class="form-label" :for="`${idPrefix}-platform`">平台</label>
      <select
        :id="`${idPrefix}-platform`"
        v-model="form.platformId"
        class="form-select"
        required
        @change="applyDefaultRegions"
      >
        <option value="" disabled>請選擇</option>
        <option v-for="platform in platformOptions" :key="platform.id" :value="platform.id">
          {{ platform.name }}
        </option>
      </select>
    </div>

    <div class="col-12 col-md-6">
      <label class="form-label" :for="`${idPrefix}-id`">平台 ID</label>
      <input
        :id="`${idPrefix}-id`"
        v-model="form.externalId"
        class="form-control"
        :class="{ 'is-invalid': !isIdValid }"
        type="text"
        autocomplete="off"
        spellcheck="false"
        placeholder="可以直接貼上整段網址"
        @change="normalizeExternalId"
      />
      <div v-if="!isIdValid" class="invalid-feedback">只能輸入英文、數字、- 和 _</div>
      <div v-if="idMessage" class="form-text">{{ idMessage }}</div>
      <div v-if="selectedPlatform?.idHint" class="form-text">{{ selectedPlatform.idHint }}</div>
    </div>

    <div v-if="canPreview" class="col-12">
      <p class="small mb-0 text-break">
        {{ isSearchLink ? '沒有填寫 ID，會連到搜尋頁：' : '訪客會連到：' }}
        <a :href="previewUrl" target="_blank" rel="noopener noreferrer">{{ previewUrl }}</a>
      </p>
    </div>

    <fieldset class="col-12 col-md-6">
      <legend class="form-label fs-6">可以觀看的地區</legend>
      <div v-for="(label, code) in regionLabels" :key="code" class="form-check form-check-inline">
        <input
          :id="`${idPrefix}-region-${code}`"
          v-model="form.regions"
          class="form-check-input"
          type="checkbox"
          :value="code"
        />
        <label class="form-check-label py-2" :for="`${idPrefix}-region-${code}`">{{ label }}</label>
      </div>
      <div class="form-text">都不勾選，前台會顯示「地區待確認」。</div>
    </fieldset>

    <div class="col-12 col-md-6">
      <label class="form-label" :for="`${idPrefix}-access`">觀看模式</label>
      <select :id="`${idPrefix}-access`" v-model="form.accessType" class="form-select">
        <option value="">待確認（前台不顯示）</option>
        <option v-for="option in accessTypeOptions" :key="option">{{ option }}</option>
      </select>
    </div>

    <div class="col-12 col-md-6">
      <label class="form-label" :for="`${idPrefix}-expire`">下架時間（台灣時間）</label>
      <input
        :id="`${idPrefix}-expire`"
        v-model="form.expireTime"
        class="form-control"
        type="datetime-local"
      />
      <div class="form-text">沒有期限就留空。</div>
    </div>

    <div class="col-12 col-md-6">
      <label class="form-label" :for="`${idPrefix}-expire-note`">下架備註</label>
      <input
        :id="`${idPrefix}-expire-note`"
        v-model="form.expireNote"
        class="form-control"
        type="text"
        maxlength="200"
        placeholder="例：授權到期，預計不續約"
      />
    </div>

    <div class="col-12">
      <label class="form-label" :for="`${idPrefix}-note`">觀看備註</label>
      <input
        :id="`${idPrefix}-note`"
        v-model="form.note"
        class="form-control"
        type="text"
        maxlength="200"
        placeholder="例：需要大會員"
      />
    </div>

    <details class="col-12" :open="Boolean(form.customUrl)">
      <summary class="py-2">例外網址（平台 ID 無法使用時才填）</summary>
      <input
        v-model="form.customUrl"
        class="form-control"
        type="url"
        aria-label="例外網址"
        placeholder="https://"
      />
      <div class="form-text">有填寫時，會優先使用這個網址。</div>
    </details>

    <div class="col-12">
      <div class="form-check form-switch">
        <input
          :id="`${idPrefix}-available`"
          v-model="form.isAvailable"
          class="form-check-input"
          type="checkbox"
          role="switch"
        />
        <label class="form-check-label" :for="`${idPrefix}-available`">
          上架中（關閉後，前台不會顯示這個連結）
        </label>
      </div>
    </div>

    <div class="col-12 d-flex flex-wrap gap-2">
      <button
        class="btn btn-primary"
        type="submit"
        :disabled="isSaving || !isIdValid || !form.platformId"
      >
        {{ isSaving ? '儲存中…' : '儲存連結' }}
      </button>
      <button class="btn btn-outline-primary" type="button" @click="emit('cancel')">取消</button>
    </div>
  </form>
</template>
