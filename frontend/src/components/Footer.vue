<script setup>
// 前台頁尾：正版導流聲明與資料來源，由 App.vue 使用。
const dataSources = [
  { name: 'AniList', url: 'https://anilist.co' },
  { name: 'Bangumi', url: 'https://bangumi.tv' },
  { name: 'bangumi-data', url: 'https://github.com/bangumi-data/bangumi-data' },
]
</script>

<template>
  <footer class="site-footer py-5 mt-5">
    <div class="container small">
      <p class="mb-2">
        本站只整理動畫資訊並連結到正版平台，不提供影片播放或下載。能否觀看與上架期限以各平台公告為準。
      </p>
      <p class="mb-2">
        點選平台按鈕會離開本站。本站與各平台沒有合作關係，作品的圖片與文字版權屬於原權利人。
      </p>
      <p class="mb-2">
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
      <!-- CC BY 4.0 要求標示來源、授權連結，以及說明有沒有修改 -->
      <p class="mb-0">
        部分中文標題與平台資料來自 bangumi-data，採用
        <a
          href="https://creativecommons.org/licenses/by/4.0/deed.zh-hant"
          target="_blank"
          rel="noopener noreferrer"
          >CC BY 4.0 授權</a
        >，本站經過篩選、繁簡轉換與人工修正。
      </p>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  border-top: 1px solid var(--site-line);
  color: var(--bs-secondary-color);
}

.site-footer p {
  max-width: 50em;
}

.site-footer a {
  color: var(--site-text);
}
</style>
