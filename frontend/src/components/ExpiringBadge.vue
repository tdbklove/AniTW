<script setup>
// 下架倒數徽章，例如「剩 3 天」「今天下架」。
import { computed } from 'vue'
import { getCountdown } from '../utils/countdownHelper.js'

const props = defineProps({
  // 含時區的下架時間，例如 2026-12-31T23:59:00+08:00
  expireAt: { type: String, required: true },
})

const countdown = computed(() => getCountdown(props.expireAt))
</script>

<template>
  <span class="badge" :class="countdown.badgeClass">{{ countdown.label }}</span>
</template>
