<script setup>
// 網站首頁，網址是 /。Phase 1 先用來確認前端、後端與資料庫有正確連接。
import { onMounted, ref } from 'vue'
import PagePlaceholder from '../components/PagePlaceholder.vue'
import { getJson } from '../services/apiClient.js'

const platformCount = ref(null)
const errorMessage = ref('')

// 頁面顯示後才向後端要資料；ref 的值改變時，畫面會自動更新。
onMounted(async () => {
  try {
    const health = await getJson('/api/health')
    platformCount.value = health.platformCount
  } catch (error) {
    errorMessage.value = error.message
  }
})
</script>

<template>
  <PagePlaceholder
    title="本季新番"
    description="查詢動畫資訊，找到台港澳可以看的正版平台。"
    phase="Phase 3"
  />

  <!-- 開發用的連線狀態，Phase 3 完成首頁時移除 -->
  <div class="mt-3" role="status">
    <div v-if="errorMessage" class="alert alert-danger">{{ errorMessage }}</div>
    <div v-else-if="platformCount !== null" class="alert alert-success">
      後端與資料庫連線正常，目前有 {{ platformCount }} 個正版平台。
    </div>
    <div v-else class="alert alert-secondary">正在確認後端連線…</div>
  </div>
</template>
