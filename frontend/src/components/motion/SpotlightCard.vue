<script setup lang="ts">
import { ref } from 'vue'
import { cn } from '@/lib/utils'

/**
 * Vue Bits–inspired monochrome SpotlightCard.
 * Casts a subtle cursor-following radial sheen (~5% foreground tint, zero neon slop).
 */
const props = withDefaults(
  defineProps<{
    class?: string
  }>(),
  {
    class: '',
  },
)

const containerRef = ref<HTMLElement | null>(null)
const mouseX = ref<number>(0)
const mouseY = ref<number>(0)
const isHovered = ref<boolean>(false)

function handleMouseMove(event: MouseEvent): void {
  const el = containerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  mouseX.value = event.clientX - rect.left
  mouseY.value = event.clientY - rect.top
}
</script>

<template>
  <div
    ref="containerRef"
    :class="
      cn(
        'relative overflow-hidden rounded-2xl border-[1.5px] border-ink bg-card shadow-[2.5px_2.5px_0_0_var(--shadow-ink)] transition-shadow duration-150',
        props.class,
      )
    "
    @mousemove="handleMouseMove"
    @mouseenter="isHovered = true"
    @mouseleave="isHovered = false"
  >
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 transition-opacity duration-200"
      :style="{
        opacity: isHovered ? 1 : 0,
        background: `radial-gradient(240px circle at ${mouseX}px ${mouseY}px, color-mix(in srgb, var(--foreground) 6%, transparent), transparent 70%)`,
      }"
    />
    <div class="relative z-10 h-full">
      <slot />
    </div>
  </div>
</template>
