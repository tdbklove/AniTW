<script setup>
// 載入失敗的提示與「重新載入」按鈕，各頁面共用。
defineProps({
  message: { type: String, required: true },
})
defineEmits(['retry'])
</script>

<template>
  <div
    class="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2"
    role="alert"
  >
    <span>{{ message }}</span>
    <button class="btn btn-sm btn-outline-danger" type="button" @click="$emit('retry')">
      重新載入
    </button>
  </div>
</template>
