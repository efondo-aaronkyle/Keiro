<script setup lang="ts">
defineProps<{
  title: string
  subtitle: string
}>()
</script>

<template>
  <section class="space-y-4">
    <div class="space-y-1">
      <h1 class="font-heading text-2xl font-semibold tracking-tight">{{ title }}</h1>
      <p class="text-sm text-muted-foreground">{{ subtitle }}</p>
    </div>

    <div class="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
      Offline-first Dexie.js schema and Laravel sync handlers are ready. Full CRUD &amp; exports
      arrive in Phase 4.
    </div>
  </section>
</template>
