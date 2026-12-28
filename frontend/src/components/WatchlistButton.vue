<script setup>
// 加入或移除「想看清單」的按鈕，卡片與詳情頁共用。
import { computed, ref } from 'vue'
import { useWatchlist } from '../composables/useWatchlist.js'

const props = defineProps({
  anime: { type: Object, required: true },
  // 卡片上只顯示圖示；詳情頁則顯示文字
  iconOnly: { type: Boolean, default: false },
})

const { isSaved, toggle } = useWatchlist()
const saved = computed(() => isSaved(props.anime.anilistId))
const label = computed(() => (saved.value ? '移出想看清單' : '加入想看清單'))
const hasSaveError = ref(false)

function handleClick() {
  hasSaveError.value = !toggle(props.anime)
}
</script>

<template>
  <button
    v-if="iconOnly"
    class="cover-button"
    type="button"
    :aria-pressed="saved"
    :aria-label="`${label}：${anime.title}`"
    :title="hasSaveError ? '瀏覽器不允許儲存' : label"
    @click="handleClick"
  >
    <i class="bi" :class="saved ? 'bi-bookmark-fill' : 'bi-bookmark'" aria-hidden="true"></i>
  </button>

  <div v-else>
    <button
      class="btn w-100"
      :class="saved ? 'btn-primary' : 'btn-outline-primary'"
      type="button"
      @click="handleClick"
    >
      <i class="bi me-1" :class="saved ? 'bi-bookmark-fill' : 'bi-bookmark'" aria-hidden="true"></i>
      {{ label }}
    </button>
    <p v-if="hasSaveError" class="small text-danger-emphasis mt-1 mb-0" role="alert">
      瀏覽器不允許儲存，請關閉無痕模式後再試。
    </p>
  </div>
</template>

<style scoped>
.cover-button {
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 0 10px;
  background: rgb(13 11 16 / 78%);
  color: #fff;
  font-size: 1.125rem;
}

/* 滑鼠移過或已經收藏時，用季節色標示。 */
.cover-button:hover,
.cover-button[aria-pressed='true'] {
  background: var(--season-color);
  color: var(--site-ink);
}
</style>
