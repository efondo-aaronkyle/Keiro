<script setup lang="ts">
defineProps<{
  title: string
  description: string
}>()
</script>

<template>
  <div
    class="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 text-center space-y-2.5"
  >
    <div
      v-if="$slots.icon"
      class="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground"
    >
      <slot name="icon" />
    </div>
    <p class="font-heading text-sm font-semibold text-foreground">{{ title }}</p>
    <p class="max-w-sm text-xs leading-relaxed text-muted-foreground">{{ description }}</p>
    <div v-if="$slots.action" class="pt-1">
      <slot name="action" />
    </div>
  </div>
</template>
