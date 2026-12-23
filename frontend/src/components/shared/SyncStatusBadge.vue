<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
import { computed } from 'vue'
import { useSyncStore } from '@/stores/sync'

const syncStore = useSyncStore()

const label = computed<string>(() => {
  if (syncStore.isSyncing) {
    return 'Syncing...'
  }
  if (!syncStore.isOnline) {
    return syncStore.pendingCount > 0
      ? `Offline · ${syncStore.pendingCount} queued`
      : 'Offline'
  }
  if (syncStore.pendingCount > 0) {
    return `${syncStore.pendingCount} pending`
  }
  if (syncStore.lastError) {
    return 'Sync Retry'
  }
  return 'Synced'
})

const dotClass = computed<string>(() => {
  if (!syncStore.isOnline || syncStore.pendingCount > 0) {
    return 'bg-status-pending'
  }
  if (syncStore.lastError) {
    return 'bg-status-error'
  }
  return 'bg-status-synced'
})
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground cursor-pointer tabular-nums"
    :title="syncStore.lastError ?? 'Click to sync with Laravel API'"
    @click="syncStore.syncNow()"
  >
    <RefreshCw v-if="syncStore.isSyncing" class="h-3 w-3 animate-spin text-foreground" />
    <span v-else class="h-2 w-2 rounded-full" :class="dotClass" />
    <span>{{ label }}</span>
  </button>
</template>
