<script setup>
// 動畫封面。固定 2:3 比例，圖片載入時版面不會跳動；沒有圖片或破圖時顯示替代圖示。
import { ref, watch } from 'vue'

const props = defineProps({
  src: { type: String, default: null },
  // 旁邊已經有標題時不用填，螢幕閱讀器才不會重複唸兩次。
  alt: { type: String, default: '' },
  // 一打開頁面就會看到的大圖設為 true，不延後載入。
  eager: { type: Boolean, default: false },
})

const hasError = ref(false)

// 換成另一張圖片時，重新嘗試載入。
watch(
  () => props.src,
  () => {
    hasError.value = false
  },
)
</script>

<template>
  <div class="cover">
    <img
      v-if="src && !hasError"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      @error="hasError = true"
    />
    <div v-else class="cover-fallback">
      <i class="bi bi-image fs-3" aria-hidden="true"></i>
      <span class="small">尚無封面</span>
    </div>
  </div>
</template>

<style scoped>
.cover {
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: 10px;
  background: var(--site-mist);
}

.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--bs-secondary-color);
}
</style>
