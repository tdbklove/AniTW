<script setup>
// 下架倒數專區，網址是 /expiring?platformId=1&region=TW，依到期時間由近到遠排序。
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ErrorMessage from '../components/ErrorMessage.vue'
import ExpiringList from '../components/ExpiringList.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useApiData } from '../composables/useApiData.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { useRouteWatch } from '../composables/useRouteWatch.js'
import { getJson } from '../services/apiClient.js'
import { regionLabels } from '../utils/textHelper.js'

usePageTitle('下架倒數')

const route = useRoute()
const router = useRouter()

// 空字串代表「全部」，getJson 會自動略過。
const filters = computed(() => ({
  platformId: String(route.query.platformId ?? ''),
  region: String(route.query.region ?? ''),
}))
const hasFilter = computed(() => filters.value.platformId !== '' || filters.value.region !== '')

const { data, isLoading, errorMessage, load } = useApiData(() =>
  getJson('/api/anime/expiring', filters.value),
)
const platforms = useApiData(() => getJson('/api/platforms'))

/** 更新網址上的篩選條件；選「全部」時把該條件從網址移除。 */
function updateFilter(name, value) {
  router.push({ query: { ...route.query, [name]: value || undefined } })
}

onMounted(platforms.load)
useRouteWatch(() => JSON.stringify(filters.value), load)
</script>

<template>
  <h1 class="h2 mb-2">下架倒數</h1>
  <p class="text-body-secondary">即將從正版平台下架的作品，越快到期的排越前面。</p>

  <form class="row g-3 mb-4" @submit.prevent>
    <div class="col-12 col-md-4 col-lg-3">
      <label class="form-label" for="expiring-platform">平台</label>
      <select
        id="expiring-platform"
        class="form-select"
        :value="filters.platformId"
        @change="updateFilter('platformId', $event.target.value)"
      >
        <option value="">全部平台</option>
        <option
          v-for="platform in platforms.data.value?.items ?? []"
          :key="platform.id"
          :value="String(platform.id)"
        >
          {{ platform.name }}
        </option>
      </select>
    </div>

    <div class="col-12 col-md-4 col-lg-3">
      <label class="form-label" for="expiring-region">地區</label>
      <select
        id="expiring-region"
        class="form-select"
        :value="filters.region"
        @change="updateFilter('region', $event.target.value)"
      >
        <option value="">全部地區</option>
        <option v-for="(label, code) in regionLabels" :key="code" :value="code">{{ label }}</option>
      </select>
    </div>
  </form>

  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />
  <ExpiringList v-else-if="data?.items.length" :items="data.items" />
  <div v-else-if="data" class="alert alert-light border">
    <template v-if="hasFilter">
      這個條件下沒有即將下架的作品。
      <RouterLink to="/expiring">查看全部</RouterLink>
    </template>
    <template v-else>目前沒有已知即將下架的作品。</template>
  </div>

  <p class="small text-body-secondary mt-4 mb-0">
    授權期限與續約狀況可能隨時變動，實際下架時間請以各平台官方公告為準。
  </p>
</template>
