<script setup>
// 載入中的轉圈動畫，各頁面共用。
defineProps({
  text: { type: String, default: '載入中…' },
})
</script>

<template>
  <div class="d-flex align-items-center justify-content-center gap-2 py-5" role="status">
    <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
    <span>{{ text }}</span>
  </div>
</template>
