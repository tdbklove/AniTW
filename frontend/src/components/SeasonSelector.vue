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
    <div class="col-12 col-md-4 col-lg-3">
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

    <div class="col-12 col-md-4 col-lg-3">
      <label class="form-label" for="season-name">季度</label>
      <select
        id="season-name"
        class="form-select"
        :value="season"
        @change="emit('change', { season: $event.target.value })"
      >
        <option v-for="option in seasonOptions" :key="option.value" :value="option.value">
          {{ option.label }}（{{ option.months }}）
        </option>
      </select>
    </div>

    <div class="col-12 col-md-4 col-lg-3">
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
