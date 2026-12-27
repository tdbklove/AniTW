<script setup>
// Phase 1 的暫時頁面內容，讓每個網址都能先確認是否正常。
// 各頁面完成後就不再使用，全部完成後可以刪除這個元件。
defineProps({
  title: { type: String, required: true },
  description: { type: String, required: true },
  // 預計完成的階段，例如「Phase 3」
  phase: { type: String, required: true },
})
</script>

<template>
  <section>
    <h1 class="h2 mb-2">{{ title }}</h1>
    <p class="text-body-secondary">{{ description }}</p>
    <div class="alert alert-light border mb-0">
      <i class="bi bi-cone-striped text-warning-emphasis me-1" aria-hidden="true"></i>
      這個頁面預計在 {{ phase }} 完成。
    </div>
  </section>
</template>
