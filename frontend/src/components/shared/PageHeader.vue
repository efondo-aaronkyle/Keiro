<script setup lang="ts">
import BlurText from '@/components/motion/BlurText.vue'

withDefaults(
  defineProps<{
    eyebrow?: string
    title: string
    subtitle?: string
    animateTitle?: boolean
  }>(),
  {
    eyebrow: undefined,
    subtitle: undefined,
    animateTitle: true,
  },
)
</script>

<template>
  <header class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
    <div class="min-w-0 flex-1 space-y-1">
      <p
        v-if="eyebrow"
        class="font-mono text-xs uppercase tracking-widest text-muted-foreground"
      >
        {{ eyebrow }}
      </p>
      <h1 class="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
        <BlurText v-if="animateTitle" :text="title" />
        <template v-else>{{ title }}</template>
      </h1>
      <p v-if="subtitle" class="text-sm text-muted-foreground">
        {{ subtitle }}
      </p>
    </div>

    <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2.5">
      <slot name="actions" />
    </div>
  </header>
</template>
