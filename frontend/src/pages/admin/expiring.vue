<script setup>
// 下架發布，網址是 /admin/expiring。
// 上方查看各平台公告，下方發布倒數；作品下架或續約時，可以在列表一鍵更新。
import { computed, onMounted, reactive, ref } from 'vue'
import ActionMessage from '../../components/ActionMessage.vue'
import AnimeAutocomplete from '../../components/AnimeAutocomplete.vue'
import AnimeSummary from '../../components/AnimeSummary.vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import ExpiringBadge from '../../components/ExpiringBadge.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAdminAction } from '../../composables/useAdminAction.js'
import { useApiData } from '../../composables/useApiData.js'
import { adminApi } from '../../services/adminApi.js'
import { toExpireAt } from '../../utils/adminHelper.js'
import { formatTaiwanTime } from '../../utils/textHelper.js'

const platforms = useApiData(() => adminApi.get('/platforms'))
const expiring = useApiData(() => adminApi.get('/expiring'))
const publishAction = useAdminAction()
const listAction = useAdminAction()

const activePlatforms = computed(() =>
  (platforms.data.value?.items ?? []).filter((platform) => platform.isActive),
)

const selectedAnime = ref(null)
const animeLinks = ref([])
const form = reactive({ target: '', expireTime: '', expireNote: '' })

// 選單的值是「link:連結編號」或「platform:平台編號」，用來分辨要更新還是新增。
// 已經有連結的平台不再列進「新增」，避免同一平台出現兩筆。
const newPlatforms = computed(() => {
  const linkedPlatformIds = new Set(animeLinks.value.map((link) => link.platformId))
  return activePlatforms.value.filter((platform) => !linkedPlatformIds.has(platform.id))
})

/** 選好動畫後，載入它已經有的平台連結。 */
async function selectAnime(anime) {
  Object.assign(form, { target: '', expireTime: '', expireNote: '' })
  animeLinks.value = []
  selectedAnime.value = null
  await publishAction.run(async () => {
    const detail = await adminApi.get(`/anime/${anime.anilistId}`)
    animeLinks.value = detail.links
    selectedAnime.value = anime
  }, '')
}

async function publish() {
  const isSuccess = await publishAction.run(async () => {
    const [type, id] = form.target.split(':')
    // 發布倒數就是要顯示在前台，所以同時標記為「已確認台灣可看」。
    const expiry = { expireAt: toExpireAt(form.expireTime), expireNote: form.expireNote }

    if (type === 'link') {
      await adminApi.put(`/links/${id}`, {
        ...expiry,
        isTwConfirmed: true,
        isAvailable: true,
      })
    } else {
      const platform = activePlatforms.value.find((item) => item.id === Number(id))
      await adminApi.post(`/anime/${selectedAnime.value.anilistId}/links`, {
        ...expiry,
        platformId: platform.id,
        isTwConfirmed: true,
        isAvailable: true,
      })
    }
  }, `已發布「${selectedAnime.value.title}」的下架倒數`)

  if (isSuccess) {
    selectedAnime.value = null
    expiring.load()
  }
}

function markRemoved(item) {
  updateItem(item, { isAvailable: false }, `已關閉「${item.title}」的連結`)
}

function markRenewed(item) {
  updateItem(
    item,
    { isAvailable: true, expireAt: null, expireNote: null },
    `「${item.title}」已續約，不再顯示倒數`,
  )
}

async function updateItem(item, changes, successText) {
  const isSuccess = await listAction.run(
    () => adminApi.put(`/links/${item.id}`, changes),
    successText,
  )
  if (isSuccess) {
    expiring.load()
  }
}

onMounted(() => {
  platforms.load()
  expiring.load()
})
</script>

<template>
  <h1 class="h2 mb-4">下架發布</h1>

  <section class="mb-5">
    <h2 class="h4 mb-3">各平台的下架公告</h2>
    <ErrorMessage
      v-if="platforms.errorMessage.value"
      :message="platforms.errorMessage.value"
      @retry="platforms.load"
    />
    <ul class="list-unstyled row g-2 mb-2">
      <li v-for="platform in activePlatforms" :key="platform.id" class="col-12 col-md-6 col-xl-4">
        <div class="border rounded p-3 h-100">
          <a
            v-if="platform.noticeUrl"
            class="fw-bold"
            :href="platform.noticeUrl"
            target="_blank"
            rel="noopener noreferrer"
            >{{ platform.name }}</a
          >
          <strong v-else>{{ platform.name }}</strong>
          <p class="small text-body-secondary mb-0">
            {{ platform.noticeNote || '還沒有備註' }}
            <template v-if="!platform.noticeUrl">（還沒設定網址）</template>
          </p>
        </div>
      </li>
    </ul>
    <RouterLink to="/admin/platforms">設定公告網址</RouterLink>
  </section>

  <section class="mb-5">
    <h2 class="h4 mb-3">發布下架倒數</h2>
    <AnimeAutocomplete class="mb-3" label="哪部動畫要下架？" @select="selectAnime" />
    <ActionMessage
      :success="publishAction.successMessage.value"
      :error="publishAction.errorMessage.value"
    />

    <form v-if="selectedAnime" class="border rounded p-3 row g-3 mx-0" @submit.prevent="publish">
      <div class="col-12"><AnimeSummary :anime="selectedAnime" /></div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="publish-target">平台</label>
        <select id="publish-target" v-model="form.target" class="form-select" required>
          <option value="" disabled>請選擇</option>
          <optgroup v-if="animeLinks.length > 0" label="已經有連結">
            <option v-for="link in animeLinks" :key="link.id" :value="`link:${link.id}`">
              {{ link.platformName }}{{ link.externalId ? `（${link.externalId}）` : ''
              }}{{ link.isAvailable ? '' : '，目前已下架' }}
            </option>
          </optgroup>
          <optgroup label="新增平台">
            <option
              v-for="platform in newPlatforms"
              :key="platform.id"
              :value="`platform:${platform.id}`"
            >
              {{ platform.name }}
            </option>
          </optgroup>
        </select>
        <div v-if="form.target.startsWith('platform:')" class="form-text">
          還沒有平台 ID，訪客會先連到搜尋頁，之後可以在動畫管理補上。
        </div>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="publish-time">下架時間（台灣時間）</label>
        <input
          id="publish-time"
          v-model="form.expireTime"
          class="form-control"
          type="datetime-local"
          required
        />
      </div>
      <div class="col-12">
        <label class="form-label" for="publish-note">下架備註</label>
        <input
          id="publish-note"
          v-model="form.expireNote"
          class="form-control"
          type="text"
          maxlength="200"
          placeholder="例：授權到期，預計不續約"
        />
      </div>
      <div class="col-12 d-flex flex-wrap gap-2">
        <button class="btn btn-primary" type="submit" :disabled="publishAction.isSaving.value">
          {{ publishAction.isSaving.value ? '發布中…' : '發布倒數' }}
        </button>
        <button class="btn btn-outline-primary" type="button" @click="selectedAnime = null">
          取消
        </button>
      </div>
    </form>
  </section>

  <section>
    <h2 class="h4 mb-3">已設定的倒數</h2>
    <ActionMessage
      :success="listAction.successMessage.value"
      :error="listAction.errorMessage.value"
    />
    <!-- 已有資料時不顯示轉圈，更新後列表才不會閃一下 -->
    <LoadingSpinner v-if="expiring.isLoading.value && !expiring.data.value" />
    <ErrorMessage
      v-else-if="expiring.errorMessage.value"
      :message="expiring.errorMessage.value"
      @retry="expiring.load"
    />

    <table v-else-if="expiring.data.value?.items.length" class="table stack-table align-middle">
      <thead>
        <tr>
          <th scope="col">動畫</th>
          <th scope="col">平台</th>
          <th scope="col">下架時間</th>
          <th scope="col">處理</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in expiring.data.value.items" :key="item.id">
          <td><AnimeSummary :anime="item" /></td>
          <td data-label="平台">{{ item.platformName }}</td>
          <td data-label="下架時間">
            <span v-if="!item.isAvailable" class="badge text-bg-secondary">連結已關閉</span>
            <ExpiringBadge v-else :expire-at="item.expireAt" />
            <span class="d-block small">{{ formatTaiwanTime(item.expireAt) }}</span>
            <span class="d-block small text-body-secondary">{{ item.expireNote }}</span>
          </td>
          <td>
            <div class="d-flex flex-wrap gap-2">
              <button
                v-if="item.isAvailable"
                class="btn btn-sm btn-outline-danger"
                type="button"
                :disabled="listAction.isSaving.value"
                @click="markRemoved(item)"
              >
                已下架
              </button>
              <button
                class="btn btn-sm btn-outline-primary"
                type="button"
                :disabled="listAction.isSaving.value"
                @click="markRenewed(item)"
              >
                已續約
              </button>
              <RouterLink
                class="btn btn-sm btn-outline-primary"
                :to="{ path: '/admin/anime', query: { id: item.anilistId } }"
              >
                編輯
              </RouterLink>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else class="alert alert-light border">還沒有設定下架倒數。</p>
  </section>
</template>
