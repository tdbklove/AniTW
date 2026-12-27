<script setup>
// 動畫詳情頁，網址是 /anime/動畫編號。檔名的 [id] 代表這一段網址會變動。
import { useRoute } from 'vue-router'
import PagePlaceholder from '../../components/PagePlaceholder.vue'

const route = useRoute()
</script>

<template>
  <PagePlaceholder
    title="動畫詳情"
    :description="`目前網址中的 AniList ID：${route.params.id}`"
    phase="Phase 3"
  />
</template>
