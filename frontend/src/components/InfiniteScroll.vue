<script setup>
// 無限捲動：放在清單最下方，快捲到這裡時就發出 load 事件，由頁面載入下一頁。
// 頁面載入中或失敗時要用 v-if 移除它，這樣才不會重複載入，也不會在失敗時一直重試。
import { onBeforeUnmount, onMounted, ref } from 'vue'

const emit = defineEmits(['load'])

// 距離畫面底部還有 600px 就先載入，捲到底時通常已經準備好了。
const PRELOAD_MARGIN = '600px 0px'

const container = ref(null)
let observer = null

onMounted(() => {
  // IntersectionObserver 由瀏覽器通知「元素進入畫面」，不用自己一直計算捲動位置。
  observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        emit('load')
      }
    },
    { rootMargin: PRELOAD_MARGIN },
  )
  observer.observe(container.value)
})

onBeforeUnmount(() => observer.disconnect())
</script>

<template>
  <!-- 平常會自動載入；保留按鈕，萬一沒有觸發時仍然可以手動按 -->
  <div ref="container" class="text-center mt-4">
    <button class="btn btn-outline-primary px-5" type="button" @click="emit('load')">
      載入更多
    </button>
  </div>
</template>
