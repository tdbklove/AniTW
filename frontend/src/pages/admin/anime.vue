<script setup>
// 動畫管理，網址是 /admin/anime?id=140960。
// 沒有 id 時顯示編輯過的動畫；有 id 時可以修改標題、別名、簡介與平台連結。
// 從訪客回報過來時，網址還會帶著 platformId 與 suggestedId。
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ActionMessage from '../../components/ActionMessage.vue'
import AnimeAutocomplete from '../../components/AnimeAutocomplete.vue'
import AnimeSummary from '../../components/AnimeSummary.vue'
import ErrorMessage from '../../components/ErrorMessage.vue'
import ExpiringBadge from '../../components/ExpiringBadge.vue'
import LinkForm from '../../components/LinkForm.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAdminAction } from '../../composables/useAdminAction.js'
import { useApiData } from '../../composables/useApiData.js'
import { useRouteWatch } from '../../composables/useRouteWatch.js'
import { adminApi } from '../../services/adminApi.js'

const route = useRoute()
const router = useRouter()

const animeId = computed(() => String(route.query.id ?? ''))
const detail = useApiData(() => adminApi.get(`/anime/${encodeURIComponent(animeId.value)}`))
const records = useApiData(() => adminApi.get('/anime-records'))
const platforms = useApiData(() => adminApi.get('/platforms'))
const anime = detail.data
const platformList = computed(() => platforms.data.value?.items ?? [])

const infoAction = useAdminAction()
const linkAction = useAdminAction()

const infoForm = reactive({
  titleZh: '',
  aliases: '',
  synopsisZh: '',
  bangumiId: '',
  isFeatured: false,
  adminNote: '',
})

// 正在編輯哪一筆連結：連結編號、'new'（新增）或 null（沒有）。
const editingLinkId = ref(null)
// 訪客建議的平台與 ID，只在剛打開頁面時使用一次。
const suggestion = ref({ platformId: null, externalId: '' })

/** 載入動畫，並把資料填進表單。 */
async function loadAnime() {
  editingLinkId.value = null
  infoAction.successMessage.value = ''
  linkAction.successMessage.value = ''

  if (!animeId.value) {
    detail.data.value = null
    records.load()
    return
  }

  await detail.load()
  if (!anime.value) {
    return
  }

  Object.assign(infoForm, {
    titleZh: anime.value.titleZh,
    aliases: anime.value.manualAliases.join(', '),
    synopsisZh: anime.value.synopsisZh,
    bangumiId: anime.value.bangumiId ?? '',
    isFeatured: anime.value.isFeatured,
    adminNote: anime.value.adminNote,
  })
  openSuggestedLink()
}

/** 從訪客回報過來時，自動打開該平台的表單。 */
function openSuggestedLink() {
  const platformId = Number(route.query.platformId) || null
  suggestion.value = { platformId, externalId: String(route.query.suggestedId ?? '') }
  if (platformId) {
    const link = anime.value.links.find((item) => item.platformId === platformId)
    editingLinkId.value = link?.id ?? 'new'
  }
}

/** 只重新載入連結，不動到上方還沒儲存的標題與簡介。 */
async function refreshLinks() {
  const latest = await adminApi.get(`/anime/${anime.value.anilistId}`)
  anime.value.links = latest.links
}

function saveInfo() {
  infoAction.run(async () => {
    await adminApi.put(`/anime/${anime.value.anilistId}`, {
      ...infoForm,
      bangumiId: infoForm.bangumiId === '' ? null : Number(infoForm.bangumiId),
    })
    // 更新畫面上方的標題，並維持其他還在編輯的內容。
    const latest = await adminApi.get(`/anime/${anime.value.anilistId}`)
    anime.value.title = latest.title
  }, '已儲存作品資料')
}

function toggleNoPlatform() {
  const willConfirm = !anime.value.noTwPlatformConfirmedAt
  infoAction.run(
    async () => {
      const result = await adminApi.put(`/anime/${anime.value.anilistId}/streaming-status`, {
        noTwPlatform: willConfirm,
      })
      anime.value.noTwPlatformConfirmedAt = result.noTwPlatformConfirmedAt
    },
    willConfirm ? '已標記台灣無正版' : '已取消標記',
  )
}

/** 打開連結表單；不是從回報過來的，就不帶入建議內容。 */
function startEditing(linkId) {
  suggestion.value = { platformId: null, externalId: '' }
  editingLinkId.value = linkId
}

function saveLink(link, body) {
  linkAction.run(async () => {
    if (link) {
      await adminApi.put(`/links/${link.id}`, body)
    } else {
      await adminApi.post(`/anime/${anime.value.anilistId}/links`, body)
    }
    await refreshLinks()
    editingLinkId.value = null
  }, '已儲存連結')
}

function removeLink(link) {
  if (!window.confirm(`確定刪除「${link.platformName}」的連結嗎？刪除後無法復原。`)) {
    return
  }
  linkAction.run(async () => {
    await adminApi.delete(`/links/${link.id}`)
    await refreshLinks()
  }, '已刪除連結')
}

function openAnime(selectedAnime) {
  router.push({ query: { id: selectedAnime.anilistId } })
}

onMounted(platforms.load)
useRouteWatch(
  () => JSON.stringify([route.query.id, route.query.platformId, route.query.suggestedId]),
  loadAnime,
)
</script>

<template>
  <h1 class="h2 mb-3">動畫管理</h1>
  <AnimeAutocomplete class="mb-4" label="找動畫來編輯" @select="openAnime" />

  <!-- 沒有選動畫：顯示編輯過的動畫 -->
  <template v-if="!animeId">
    <h2 class="h4 mb-3">編輯過的動畫</h2>
    <LoadingSpinner v-if="records.isLoading.value" />
    <ErrorMessage
      v-else-if="records.errorMessage.value"
      :message="records.errorMessage.value"
      @retry="records.load"
    />
    <ul v-else-if="records.data.value?.items.length" class="list-unstyled row g-3">
      <li
        v-for="item in records.data.value.items"
        :key="item.anilistId"
        class="col-12 col-md-6 col-xl-4"
      >
        <RouterLink
          class="d-block border rounded p-3 h-100 text-reset text-decoration-none"
          :to="{ query: { id: item.anilistId } }"
        >
          <AnimeSummary :anime="item" />
        </RouterLink>
      </li>
    </ul>
    <p v-else class="alert alert-light border">還沒有編輯過的動畫，可以從上方搜尋開始。</p>
  </template>

  <LoadingSpinner v-else-if="detail.isLoading.value" />
  <ErrorMessage
    v-else-if="detail.errorMessage.value"
    :message="detail.errorMessage.value"
    @retry="loadAnime"
  />

  <template v-else-if="anime">
    <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
      <AnimeSummary :anime="anime" />
      <div class="d-flex flex-wrap gap-2">
        <RouterLink class="btn btn-outline-primary btn-sm" :to="`/anime/${anime.anilistId}`">
          查看前台
        </RouterLink>
        <RouterLink class="btn btn-outline-primary btn-sm" to="/admin/anime">
          編輯過的動畫
        </RouterLink>
      </div>
    </div>

    <section class="mb-5">
      <h2 class="h4 mb-3">平台連結</h2>
      <ActionMessage
        :success="linkAction.successMessage.value"
        :error="linkAction.errorMessage.value"
      />
      <p v-if="suggestion.externalId" class="alert alert-warning py-2">
        已填入訪客建議的 ID，請打開網址確認正確後再儲存。
      </p>

      <ul class="list-unstyled d-grid gap-2">
        <li v-for="link in anime.links" :key="link.id" class="border rounded p-3">
          <LinkForm
            v-if="editingLinkId === link.id && platformList.length > 0"
            :link="link"
            :platforms="platformList"
            :anime-title="anime.title"
            :suggested-id="suggestion.externalId"
            :is-saving="linkAction.isSaving.value"
            @submit="(body) => saveLink(link, body)"
            @cancel="editingLinkId = null"
          />
          <div v-else class="d-flex flex-wrap align-items-center gap-2">
            <strong :class="{ 'text-body-secondary': !link.isAvailable }">
              {{ link.platformName }}
            </strong>
            <span v-if="!link.isAvailable" class="badge text-bg-secondary">
              {{ link.isTwConfirmed ? '已下架' : '台灣不能看' }}
            </span>
            <span v-else-if="!link.isTwConfirmed" class="badge text-bg-warning">台灣待確認</span>
            <ExpiringBadge v-else-if="link.expireAt" :expire-at="link.expireAt" />
            <span class="badge text-bg-light border fw-normal">
              {{ link.source === 'manual' ? '人工確認' : '自動匯入' }}
            </span>
            <span class="small text-body-secondary text-break">
              {{ link.externalId || link.customUrl || '沒有 ID，連到搜尋頁' }}
            </span>
            <div class="ms-auto d-flex gap-2">
              <button
                class="btn btn-sm btn-outline-primary"
                type="button"
                @click="startEditing(link.id)"
              >
                編輯
              </button>
              <button
                v-if="link.source === 'manual'"
                class="btn btn-sm btn-outline-danger"
                type="button"
                :disabled="linkAction.isSaving.value"
                @click="removeLink(link)"
              >
                刪除
              </button>
            </div>
          </div>
        </li>
        <li v-if="editingLinkId === 'new' && platformList.length > 0" class="border rounded p-3">
          <h3 class="h6">新增連結</h3>
          <LinkForm
            :platforms="platformList"
            :anime-title="anime.title"
            :suggested-id="suggestion.externalId"
            :default-platform-id="suggestion.platformId"
            :is-saving="linkAction.isSaving.value"
            @submit="(body) => saveLink(null, body)"
            @cancel="editingLinkId = null"
          />
        </li>
      </ul>
      <button
        v-if="editingLinkId !== 'new'"
        class="btn btn-primary"
        type="button"
        @click="startEditing('new')"
      >
        新增連結
      </button>

      <details v-if="anime.externalLinks.length > 0" class="mt-3">
        <summary class="py-2">AniList 列出的平台（僅供參考）</summary>
        <p class="small text-body-secondary mb-1">
          AniList 沒有標明台灣能不能看，請打開確認後再自行新增。
        </p>
        <a
          v-for="link in anime.externalLinks"
          :key="link.url"
          class="d-inline-block py-2 me-3"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          >{{ link.site }}{{ link.language ? `（${link.language}）` : '' }}</a
        >
      </details>
    </section>

    <section>
      <h2 class="h4 mb-3">作品資料</h2>
      <form class="row g-3" @submit.prevent="saveInfo">
        <div class="col-12 col-lg-6">
          <label class="form-label" for="info-title">繁中標題</label>
          <input
            id="info-title"
            v-model="infoForm.titleZh"
            class="form-control"
            type="text"
            maxlength="200"
            :placeholder="anime.automaticTitle"
          />
          <div class="form-text">留空會使用「{{ anime.automaticTitle }}」。</div>
        </div>

        <div class="col-12 col-lg-6">
          <label class="form-label" for="info-aliases">別名</label>
          <input
            id="info-aliases"
            v-model="infoForm.aliases"
            class="form-control"
            type="text"
            maxlength="2000"
            placeholder="例：間諜家家酒, 間諜過家家"
          />
          <div class="form-text">
            多個別名用逗號分開，搜尋時都找得到。
            <template v-if="anime.importedAliases.length > 0">
              自動匯入的別名：{{ anime.importedAliases.join('、') }}
            </template>
          </div>
        </div>

        <div class="col-12">
          <label class="form-label" for="info-synopsis">繁中簡介</label>
          <textarea
            id="info-synopsis"
            v-model="infoForm.synopsisZh"
            class="form-control"
            rows="5"
            maxlength="5000"
          ></textarea>
          <div class="form-text">留空會使用 Bangumi 或 AniList 的簡介。</div>
        </div>

        <div class="col-12 col-lg-6">
          <label class="form-label" for="info-bangumi">Bangumi ID</label>
          <input
            id="info-bangumi"
            v-model="infoForm.bangumiId"
            class="form-control"
            type="number"
            min="1"
            max="999999999"
            :placeholder="String(anime.automaticBangumiId ?? '沒有自動配對')"
          />
          <div class="form-text">只有自動配對錯誤時才需要填。</div>
        </div>

        <div class="col-12 col-lg-6">
          <label class="form-label" for="info-note">內部備註</label>
          <input
            id="info-note"
            v-model="infoForm.adminNote"
            class="form-control"
            type="text"
            maxlength="1000"
          />
          <div class="form-text">前台看不到。</div>
        </div>

        <div class="col-12">
          <div class="form-check form-switch">
            <input
              id="info-featured"
              v-model="infoForm.isFeatured"
              class="form-check-input"
              type="checkbox"
              role="switch"
            />
            <label class="form-check-label" for="info-featured">放進首頁的「站長精選」</label>
          </div>
        </div>

        <div class="col-12">
          <ActionMessage
            :success="infoAction.successMessage.value"
            :error="infoAction.errorMessage.value"
          />
          <button class="btn btn-primary" type="submit" :disabled="infoAction.isSaving.value">
            {{ infoAction.isSaving.value ? '儲存中…' : '儲存作品資料' }}
          </button>
        </div>
      </form>

      <hr class="my-4" />
      <p class="mb-2">
        <template v-if="anime.noTwPlatformConfirmedAt">
          {{ anime.noTwPlatformConfirmedAt }} 確認過台灣沒有正版平台，90 天後會提醒複查。
        </template>
        <template v-else>查過各平台都沒有上架時，可以標記台灣無正版。</template>
      </p>
      <button
        class="btn btn-outline-primary"
        type="button"
        :disabled="infoAction.isSaving.value"
        @click="toggleNoPlatform"
      >
        {{ anime.noTwPlatformConfirmedAt ? '取消標記' : '確認台灣無正版' }}
      </button>
    </section>
  </template>
</template>
