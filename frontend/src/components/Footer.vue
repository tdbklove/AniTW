<script setup>
// 前台頁尾：正版導流聲明與資料來源，由 App.vue 使用。
const dataSources = [
  { name: 'AniList', url: 'https://anilist.co' },
  { name: 'Bangumi', url: 'https://bangumi.tv' },
  { name: 'bangumi-data（CC BY 4.0）', url: 'https://github.com/bangumi-data/bangumi-data' },
]
</script>

<template>
  <footer class="border-top py-4 mt-4">
    <div class="container small text-body-secondary">
      <p class="mb-2">
        本站只整理動畫資訊並連結到正版平台，不提供影片播放或下載。觀看地區與期限以各平台公告為準。
      </p>
      <p class="mb-0">
        資料來源：
        <a
          v-for="source in dataSources"
          :key="source.url"
          class="d-inline-block me-3"
          :href="source.url"
          target="_blank"
          rel="noopener noreferrer"
          >{{ source.name }}</a
        >
      </p>
    </div>
  </footer>
</template>
