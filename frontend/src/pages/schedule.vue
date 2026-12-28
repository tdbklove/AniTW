<script setup>
// 每日追番節目表，網址是 /schedule。電腦版七天並排；手機與平板一次看一天。
import { computed, onMounted, ref } from 'vue'
import ErrorMessage from '../components/ErrorMessage.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import ScheduleItem from '../components/ScheduleItem.vue'
import { useApiData } from '../composables/useApiData.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { useWatchlist } from '../composables/useWatchlist.js'
import { getJson } from '../services/apiClient.js'
import { getShortPlatformName } from '../utils/textHelper.js'

usePageTitle('節目表')

// 後端固定從週一開始排列，順序和這裡相同。
const weekdayNames = ['一', '二', '三', '四', '五', '六', '日']

const { isSaved } = useWatchlist()
const { data, isLoading, errorMessage, load } = useApiData(() => getJson('/api/anime/schedule'))

const selectedPlatformId = ref(null)
const onlyWatchlist = ref(false)
// 手機版目前選擇的日期；null 代表還沒選過，先顯示今天。
const selectedDate = ref(null)

const days = computed(() =>
  (data.value?.days ?? []).map((day, index) => ({
    ...day,
    name: weekdayNames[index],
    // 2026-12-27 → 12/27
    dateText: day.date.slice(5).replace('-', '/'),
    items: day.items.filter(matchesFilters),
  })),
)
const activeDate = computed(
  () => selectedDate.value ?? days.value.find((day) => day.isToday)?.date ?? null,
)

// 只列出這一週真的有作品的平台，避免選了之後什麼都沒有。
const platforms = computed(() => {
  const platformMap = new Map()
  for (const item of (data.value?.days ?? []).flatMap((day) => day.items)) {
    for (const link of item.links) {
      platformMap.set(link.platformId, getShortPlatformName(link.platformName))
    }
  }
  return [...platformMap].map(([id, name]) => ({ id, name }))
})

/** 同時符合「平台」與「想看清單」兩個條件才顯示。 */
function matchesFilters(item) {
  const matchesPlatform =
    selectedPlatformId.value === null ||
    item.links.some((link) => link.platformId === selectedPlatformId.value)
  return matchesPlatform && (!onlyWatchlist.value || isSaved(item.anilistId))
}

onMounted(load)
</script>

<template>
  <h1 class="page-title mb-1">這週播什麼</h1>
  <p class="text-body-secondary mb-4">
    這裡是日本播出時間換算成的台灣時間，各平台的上架時間可能比較晚。收藏人數很少的短片不會列出。
  </p>

  <LoadingSpinner v-if="isLoading" />
  <ErrorMessage v-else-if="errorMessage" :message="errorMessage" @retry="load" />

  <template v-else-if="data">
    <div
      class="d-flex flex-wrap align-items-center gap-2 mb-3"
      role="group"
      aria-label="篩選節目表"
    >
      <button
        class="btn"
        :class="selectedPlatformId === null ? 'btn-primary' : 'btn-outline-primary'"
        type="button"
        :aria-pressed="selectedPlatformId === null"
        @click="selectedPlatformId = null"
      >
        全部平台
      </button>
      <button
        v-for="platform in platforms"
        :key="platform.id"
        class="btn"
        :class="selectedPlatformId === platform.id ? 'btn-primary' : 'btn-outline-primary'"
        type="button"
        :aria-pressed="selectedPlatformId === platform.id"
        @click="selectedPlatformId = platform.id"
      >
        {{ platform.name }}
      </button>
      <button
        class="btn ms-lg-auto"
        :class="onlyWatchlist ? 'btn-primary' : 'btn-outline-primary'"
        type="button"
        :aria-pressed="onlyWatchlist"
        @click="onlyWatchlist = !onlyWatchlist"
      >
        <i class="bi bi-bookmark-fill" aria-hidden="true"></i> 只看想看清單
      </button>
    </div>

    <!-- 手機與平板：先選星期，再看那一天 -->
    <div class="day-tabs d-lg-none" role="group" aria-label="選擇星期">
      <button
        v-for="day in days"
        :key="day.date"
        class="day-tab"
        :class="{ 'is-active': day.date === activeDate }"
        type="button"
        :aria-pressed="day.date === activeDate"
        @click="selectedDate = day.date"
      >
        {{ day.name }}
        <span class="day-tab-note">{{ day.isToday ? '今天' : day.dateText }}</span>
      </button>
    </div>

    <div class="week">
      <section
        v-for="day in days"
        :key="day.date"
        class="day"
        :class="{ 'is-today': day.isToday, 'd-none d-lg-block': day.date !== activeDate }"
      >
        <h2 class="day-title">
          {{ day.isToday ? `今天 週${day.name}` : `週${day.name}` }}
          <span class="day-date">{{ day.dateText }}</span>
        </h2>
        <ScheduleItem
          v-for="item in day.items"
          :key="`${item.anilistId}-${item.airingAt}`"
          :item="item"
          :wide="day.isToday"
        />
        <p v-if="day.items.length === 0" class="day-empty mb-0">
          {{ onlyWatchlist ? '想看清單裡沒有這天播出的作品' : '這天沒有符合的作品' }}
        </p>
      </section>
    </div>
  </template>
</template>

<style scoped>
.day-tabs {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.25rem;
  margin-bottom: 0.75rem;
}

.day-tab {
  min-height: 3.5rem;
  padding: 0.25rem 0;
  border: 0;
  border-radius: 8px;
  background: var(--site-mist);
  color: var(--site-text);
  font-size: 1.25rem;
  font-weight: 900;
  line-height: 1.2;
}

.day-tab.is-active {
  background: var(--season-color);
  color: var(--site-ink);
}

.day-tab-note {
  display: block;
  font-size: 0.75rem;
  font-weight: 400;
}

.day {
  min-width: 0;
  padding: 0 1rem 1rem;
  border-radius: var(--site-radius);
  background: var(--site-mist);
}

/* 今天：上緣加一條季節色，星期也換成季節色。 */
.day.is-today {
  box-shadow: inset 0 4px var(--season-color);
}

.is-today .day-title {
  color: var(--season-color);
}

.day-title {
  margin: 0;
  padding-block: 0.875rem 0.625rem;
  font-size: 1.75rem;
  font-weight: 900;
}

.day-date {
  font-size: 0.875rem;
  font-weight: 400;
}

.day-empty {
  padding-block: 0.75rem;
  border-top: 2px solid var(--site-line);
}

/* 平板：選到的那一天分成兩欄，不會只用到半個畫面。 */
@media (min-width: 768px) and (max-width: 991.98px) {
  .day {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 1.5rem;
  }

  .day-title,
  .day-empty {
    grid-column: 1 / -1;
  }
}

/* 電腦：七天並排，今天那一欄比較寬。 */
@media (min-width: 992px) {
  .week {
    display: flex;
    gap: 0.375rem;
  }

  .day {
    flex: 1 1 0;
    padding-inline: 0.625rem;
  }

  .day.is-today {
    flex-grow: 1.7;
    padding-inline: 0.875rem;
  }

  .day-title {
    font-size: 1.375rem;
  }

  .is-today .day-title {
    font-size: 1.75rem;
  }
}
</style>
