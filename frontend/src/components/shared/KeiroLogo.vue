<script setup lang="ts">
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'lg'
    class?: string
  }>(),
  {
    size: 'md',
    class: '',
  },
)

const sizeClass: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'size-7 rounded-md',
  md: 'size-9 rounded-lg',
  lg: 'size-11 rounded-lg',
}
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden border-[1.5px] border-ink bg-primary shadow-[2px_2px_0_0_var(--shadow-ink)] select-none',
        sizeClass[props.size],
        props.class,
      )
    "
  >
    <img
      src="/keiro-logo.png"
      alt="Keiro"
      class="h-full w-full object-cover"
      draggable="false"
    >
  </span>
</template>
