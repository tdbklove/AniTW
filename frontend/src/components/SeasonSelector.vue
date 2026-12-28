<script setup>
// 年份、季度與排序篩選器，由歷年總覽頁使用。
// 這裡不自己保存選擇結果，而是通知頁面更新網址，網址才是唯一的依據。
import { getYearOptions, seasonOptions } from '../utils/seasonHelper.js'

defineProps({
  year: { type: Number, required: true },
  season: { type: String, required: true },
  sort: { type: String, required: true },
})

const emit = defineEmits(['change'])
const yearOptions = getYearOptions()
</script>

<template>
  <form class="row g-3" @submit.prevent>
    <div class="col-12 col-md-3">
      <label class="form-label" for="season-year">年份</label>
      <select
        id="season-year"
        class="form-select"
        :value="year"
        @change="emit('change', { year: $event.target.value })"
      >
        <option v-for="option in yearOptions" :key="option" :value="option">{{ option }}</option>
      </select>
    </div>

    <div class="col-12 col-md-6 col-lg-5">
      <fieldset>
        <legend class="form-label fs-6">季度</legend>
        <!-- btn-check 會隱藏圓形選項，改用後面的 label 當按鈕，鍵盤一樣可以操作 -->
        <div class="btn-group w-100">
          <template v-for="option in seasonOptions" :key="option.value">
            <input
              :id="`season-${option.value}`"
              class="btn-check"
              type="radio"
              name="season"
              :value="option.value"
              :checked="option.value === season"
              @change="emit('change', { season: option.value })"
            />
            <label class="btn btn-season-option" :for="`season-${option.value}`">
              {{ option.label }}
              <small class="d-block fw-normal">{{ option.months }}</small>
            </label>
          </template>
        </div>
      </fieldset>
    </div>

    <div class="col-12 col-md-3">
      <label class="form-label" for="season-sort">排序</label>
      <select
        id="season-sort"
        class="form-select"
        :value="sort"
        @change="emit('change', { sort: $event.target.value })"
      >
        <option value="popularity">收藏人數最多</option>
        <option value="score">評分最高</option>
        <option value="trending">近期最熱門</option>
      </select>
    </div>
  </form>
</template>

<style scoped>
.btn-season-option {
  --bs-btn-bg: var(--site-bg);
  --bs-btn-color: var(--site-text);
  --bs-btn-border-color: var(--site-line);
  --bs-btn-hover-bg: var(--site-line);
  --bs-btn-hover-color: var(--site-text);
  --bs-btn-hover-border-color: var(--site-line);
  --bs-btn-active-bg: var(--season-color);
  --bs-btn-active-color: var(--site-ink);
  --bs-btn-active-border-color: var(--season-color);
}

/* 月份文字較長，縮小左右留白，手機上才放得下四個按鈕。 */
.btn-season-option {
  --bs-btn-padding-x: 0.25rem;
  --bs-btn-border-radius: var(--site-radius);
  line-height: 1.25;
}
</style>
