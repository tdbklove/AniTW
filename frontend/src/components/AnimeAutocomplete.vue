<script setup>
// 模糊關鍵字選單：輸入「間諜」就列出所有相關動畫。後台所有需要挑選動畫的地方都使用它。
// 選好後會發出 select 事件，並附上該動畫的資料。
import { onBeforeUnmount, ref } from 'vue'
import AnimeSummary from './AnimeSummary.vue'
import { adminApi } from '../services/adminApi.js'

const props = defineProps({
  // 同一頁使用兩個以上時，要給不同的 id
  inputId: { type: String, default: 'anime-autocomplete' },
  label: { type: String, default: '搜尋動畫' },
})
const emit = defineEmits(['select'])

const DEBOUNCE_MS = 300

const searchKeyword = ref('')
const suggestionList = ref([])
const activeIndex = ref(-1)
const isOpen = ref(false)
const isLoading = ref(false)
const message = ref('')

// 中文輸入法正在選字時為 true，這段時間不送出查詢。
let isComposing = false
let debounceTimer = null
let latestRequestId = 0

/** 每次輸入都重新計時，停下來 300 毫秒後才真正查詢（防抖）。 */
function scheduleSearch() {
  clearTimeout(debounceTimer)
  // 號碼加 1，讓還在路上的舊查詢結果失效。
  latestRequestId += 1

  if (isComposing) {
    return
  }
  if (searchKeyword.value.trim().length < 2) {
    closeList()
    isLoading.value = false
    return
  }
  debounceTimer = setTimeout(fetchSuggestions, DEBOUNCE_MS)
}

function handleInput(event) {
  searchKeyword.value = event.target.value
  scheduleSearch()
}

function handleCompositionStart() {
  isComposing = true
  clearTimeout(debounceTimer)
}

/** 選字完成後才開始查詢，避免打「間諜」的注音途中送出多次請求。 */
function handleCompositionEnd(event) {
  isComposing = false
  handleInput(event)
}

async function fetchSuggestions() {
  const requestId = latestRequestId
  isLoading.value = true
  message.value = ''

  try {
    const { items } = await adminApi.get('/anime/suggest', { q: searchKeyword.value.trim() })
    if (requestId !== latestRequestId) {
      return
    }
    suggestionList.value = items
    activeIndex.value = -1
    message.value = items.length === 0 ? '找不到符合的動畫，試試日文原名或 AniList ID。' : ''
    isOpen.value = true
  } catch (error) {
    if (requestId === latestRequestId) {
      suggestionList.value = []
      message.value = error.message
      isOpen.value = true
    }
  } finally {
    if (requestId === latestRequestId) {
      isLoading.value = false
    }
  }
}

function closeList() {
  isOpen.value = false
  suggestionList.value = []
  activeIndex.value = -1
}

function selectAnime(anime) {
  searchKeyword.value = ''
  closeList()
  emit('select', anime)
}

/** 上下鍵移動、Enter 選取、Esc 關閉。 */
function handleKeydown(event) {
  // 選字時按的 Enter 是確認文字，不是選取動畫。
  if (isComposing || event.isComposing) {
    return
  }

  const count = suggestionList.value.length
  if (event.key === 'Escape') {
    closeList()
  } else if (event.key === 'Enter') {
    // 避免誤送出外層的表單。
    event.preventDefault()
    if (activeIndex.value >= 0) {
      selectAnime(suggestionList.value[activeIndex.value])
    }
  } else if (count > 0 && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    // 用餘數讓選項到底後回到第一個；還沒選時按上鍵會到最後一個。
    activeIndex.value =
      activeIndex.value === -1 && step === -1
        ? count - 1
        : (activeIndex.value + step + count) % count
    document
      .getElementById(`${props.inputId}-option-${activeIndex.value}`)
      ?.scrollIntoView({ block: 'nearest' })
  }
}

onBeforeUnmount(() => clearTimeout(debounceTimer))
</script>

<template>
  <div class="position-relative">
    <label class="form-label" :for="inputId">{{ label }}</label>
    <!-- 這裡不用 v-model，因為要自己控制中文選字期間的行為 -->
    <input
      :id="inputId"
      :value="searchKeyword"
      class="form-control"
      type="text"
      maxlength="50"
      autocomplete="off"
      placeholder="輸入 2 個字以上的名稱、別名或 AniList ID"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="isOpen"
      :aria-controls="`${inputId}-list`"
      :aria-activedescendant="activeIndex >= 0 ? `${inputId}-option-${activeIndex}` : undefined"
      @input="handleInput"
      @compositionstart="handleCompositionStart"
      @compositionend="handleCompositionEnd"
      @keydown="handleKeydown"
      @blur="closeList"
    />
    <p v-if="isLoading" class="form-text mb-0" role="status">搜尋中…</p>

    <div v-show="isOpen" class="suggestion-panel">
      <p v-if="message" class="p-3 mb-0" role="status">{{ message }}</p>
      <div :id="`${inputId}-list`" class="list-group list-group-flush" role="listbox">
        <!-- 用 mousedown.prevent 保留輸入框的焦點，否則 blur 會先把選單關掉 -->
        <div
          v-for="(anime, index) in suggestionList"
          :id="`${inputId}-option-${index}`"
          :key="anime.anilistId"
          class="list-group-item suggestion-item"
          :class="{ 'is-active': index === activeIndex }"
          role="option"
          :aria-selected="index === activeIndex"
          @mousedown.prevent
          @click="selectAnime(anime)"
        >
          <AnimeSummary :anime="anime">
            <p v-if="anime.aliases.length > 0" class="small text-body-secondary mb-0">
              別名：{{ anime.aliases.slice(0, 4).join('、') }}
            </p>
            <span v-if="anime.isMaintained" class="badge text-bg-success">已維護</span>
          </AnimeSummary>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.suggestion-panel {
  position: absolute;
  z-index: 20;
  width: 100%;
  max-height: 420px;
  margin-top: 4px;
  overflow-y: auto;
  border: 1px solid #a99bbb;
  border-radius: 6px;
  background: #fff;
}

.suggestion-item {
  cursor: pointer;
}

.suggestion-item:hover,
.suggestion-item.is-active {
  background: var(--site-mist);
}
</style>
