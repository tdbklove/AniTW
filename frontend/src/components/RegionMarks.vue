<script setup>
// 「台 港 澳」地區標記：可以觀看的地區是實心，不能觀看的是空心加刪除線。
// 同時用外觀與文字區分，不只依靠顏色，色弱的訪客也能分辨。
import { computed } from 'vue'
import { regionLabels } from '../utils/textHelper.js'

const props = defineProps({
  // 例如 ['TW', 'HK']；空陣列代表地區待確認
  regions: { type: Array, required: true },
})

const marks = [
  { code: 'TW', text: '台' },
  { code: 'HK', text: '港' },
  { code: 'MO', text: '澳' },
]

const description = computed(
  () => `可觀看地區：${props.regions.map((code) => regionLabels[code]).join('、')}`,
)
</script>

<template>
  <span v-if="regions.length === 0" class="badge text-bg-light border fw-normal"> 地區待確認 </span>
  <span v-else class="region-marks" role="img" :aria-label="description" :title="description">
    <span
      v-for="mark in marks"
      :key="mark.code"
      class="region-mark"
      :class="{ 'is-available': regions.includes(mark.code) }"
      >{{ mark.text }}</span
    >
  </span>
</template>

<style scoped>
.region-marks {
  display: inline-flex;
  flex-shrink: 0;
  gap: 2px;
}

.region-mark {
  display: grid;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 1px solid #cfc5da;
  border-radius: 3px;
  color: #7b6f89;
  font-size: 0.8125rem;
  text-decoration: line-through;
}

.region-mark.is-available {
  border-color: var(--site-teal);
  background: var(--site-teal);
  color: #fff;
  font-weight: 700;
  text-decoration: none;
}
</style>
