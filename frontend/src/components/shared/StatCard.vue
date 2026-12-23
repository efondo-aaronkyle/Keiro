<script setup lang="ts">
import CountUp from '@/components/motion/CountUp.vue'

defineProps<{
  label: string
  value?: string
  numericValue?: number
  formatter?: (val: number) => string
  suffix?: string
  hint?: string
}>()
</script>

<template>
  <article
    class="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-2 transition-colors hover:border-foreground/20"
  >
    <div class="flex items-center justify-between text-xs text-muted-foreground">
      <span>{{ label }}</span>
      <slot name="icon" />
    </div>

    <p class="font-mono text-lg sm:text-xl font-semibold tabular-nums">
      <template v-if="typeof numericValue === 'number'">
        <CountUp :to="numericValue" :formatter="formatter" />
        <span v-if="suffix" class="ml-1 text-sm font-normal text-muted-foreground">{{ suffix }}</span>
      </template>
      <template v-else>
        {{ value }}
      </template>
    </p>

    <p v-if="hint" class="font-mono text-xs text-muted-foreground tabular-nums">
      {{ hint }}
    </p>
  </article>
</template>
