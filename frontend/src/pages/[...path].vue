<script setup>
// 404 頁面：網址不符合其他頁面時顯示。
import { usePageTitle } from '../composables/usePageTitle.js'

usePageTitle('找不到頁面')
</script>

<template>
  <section class="text-center py-5">
    <h1 class="h2">找不到這個頁面</h1>
    <p class="text-body-secondary">網址可能有誤，或頁面已經移除。</p>
    <RouterLink class="btn btn-primary" to="/">回到首頁</RouterLink>
  </section>
</template>
