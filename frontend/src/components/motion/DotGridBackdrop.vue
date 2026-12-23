<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { cn } from '@/lib/utils'

/**
 * Vue Bits–inspired monochrome DotGridBackdrop.
 * Renders a subtle ambient drifting dot grid with a gentle cursor-proximity sheen.
 * Supports `scoped` mode (absolute inside parent container) so dots stay strictly in the body area.
 */
const props = withDefaults(
  defineProps<{
    scoped?: boolean
    class?: string
  }>(),
  {
    scoped: false,
    class: '',
  },
)

const containerRef = ref<HTMLElement | null>(null)
const pointerX = ref<number>(-400)
const pointerY = ref<number>(-400)
const pointerActive = ref<boolean>(false)
let rafId: number | null = null
let pendingX = -400
let pendingY = -400

function handlePointerMove(event: PointerEvent): void {
  if (props.scoped && containerRef.value) {
    const rect = containerRef.value.getBoundingClientRect()
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom

    if (!inside) {
      pointerActive.value = false
      return
    }
    pendingX = event.clientX - rect.left
    pendingY = event.clientY - rect.top
  } else {
    pendingX = event.clientX
    pendingY = event.clientY
  }

  pointerActive.value = true

  if (rafId === null) {
    rafId = requestAnimationFrame(() => {
      pointerX.value = pendingX
      pointerY.value = pendingY
      rafId = null
    })
  }
}

function handlePointerLeave(): void {
  pointerActive.value = false
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return
  }
  window.addEventListener('pointermove', handlePointerMove, { passive: true })
  document.addEventListener('mouseleave', handlePointerLeave)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', handlePointerMove)
  document.removeEventListener('mouseleave', handlePointerLeave)
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
  }
})
</script>

<template>
  <div
    ref="containerRef"
    aria-hidden="true"
    :class="
      cn(
        'pointer-events-none inset-0 z-0 overflow-hidden',
        scoped ? 'absolute' : 'fixed',
        props.class,
      )
    "
  >
    <!-- Base slow-drifting monochrome dot grid -->
    <div class="keiro-animated-dots absolute -inset-6" />

    <!-- Subtle top radial vignette for editorial depth -->
    <div
      class="absolute inset-0"
      style="background: radial-gradient(ellipse 80% 50% at 50% -10%, color-mix(in srgb, var(--foreground) 5%, transparent), transparent 70%);"
    />

    <!-- Interactive monochrome dot highlight following pointer -->
    <div
      class="keiro-interactive-dots absolute inset-0 transition-opacity duration-300"
      :style="{
        opacity: pointerActive ? 1 : 0,
        maskImage: `radial-gradient(240px circle at ${pointerX}px ${pointerY}px, black 0%, transparent 75%)`,
        WebkitMaskImage: `radial-gradient(240px circle at ${pointerX}px ${pointerY}px, black 0%, transparent 75%)`,
      }"
    />
  </div>
</template>
