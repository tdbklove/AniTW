<script setup>
// 顯示後台動作的結果：綠色代表成功，紅色代表失敗。搭配 useAdminAction.js 使用。
defineProps({
  success: { type: String, default: '' },
  error: { type: String, default: '' },
})
</script>

<template>
  <!-- 外層一直存在，螢幕閱讀器才能在內容改變時唸出來 -->
  <div aria-live="polite">
    <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
    <div v-else-if="success" class="alert alert-success py-2">{{ success }}</div>
  </div>
</template>
