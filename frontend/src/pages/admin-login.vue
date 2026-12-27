<script setup>
// 站長登入頁，網址是 /admin-login。登入功能會在 Phase 4 完成。
import PagePlaceholder from '../components/PagePlaceholder.vue'
</script>

<template>
  <main class="container py-5">
    <PagePlaceholder title="站長登入" description="輸入管理密碼後進入後台。" phase="Phase 4" />
    <RouterLink class="btn btn-outline-secondary mt-3" to="/">返回前台</RouterLink>
  </main>
</template>
