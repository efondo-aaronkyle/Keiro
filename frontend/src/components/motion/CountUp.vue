<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

/**
 * Vue Bits–inspired smooth numeric count-up ticker.
 * Honors prefers-reduced-motion automatically.
 */
const props = withDefaults(
  defineProps<{
    to: number
    durationMs?: number
    decimals?: number
    formatter?: (value: number) => string
  }>(),
  {
    durationMs: 480,
    decimals: 0,
    formatter: undefined,
  },
)

const current = ref<number>(props.to)
let frameId: number | null = null

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function animateTo(target: number): void {
  if (frameId !== null) {
    cancelAnimationFrame(frameId)
    frameId = null
  }

  if (prefersReducedMotion() || props.durationMs <= 0) {
    current.value = target
    return
  }

  const startValue = current.value
  const delta = target - startValue
  if (delta === 0) return

  const startTime = performance.now()

  const step = (now: number): void => {
    const progress = Math.min(1, (now - startTime) / props.durationMs)
    const eased = 1 - Math.pow(1 - progress, 3)
    current.value = startValue + delta * eased

    if (progress < 1) {
      frameId = requestAnimationFrame(step)
    } else {
      current.value = target
      frameId = null
    }
  }

  frameId = requestAnimationFrame(step)
}

const displayValue = computed<string>(() => {
  if (props.formatter) {
    return props.formatter(Math.round(current.value))
  }
  if (props.decimals > 0) {
    return current.value.toFixed(props.decimals)
  }
  return String(Math.round(current.value))
})

watch(
  () => props.to,
  (next) => animateTo(next),
)

onMounted(() => {
  current.value = 0
  animateTo(props.to)
})

onBeforeUnmount(() => {
  if (frameId !== null) {
    cancelAnimationFrame(frameId)
  }
})
</script>

<template>
  <span class="tabular-nums">{{ displayValue }}</span>
</template>
