<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { CheckCircle2, Database, RefreshCw } from 'lucide-vue-next'
import { computed } from 'vue'
import { checkApiHealth } from '@/lib/api-client'
import { formatDurationMinutes } from '@/lib/duration'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'

const authStore = useAuthStore()
const syncStore = useSyncStore()

const healthQuery = useQuery({
  queryKey: ['system', 'health'],
  queryFn: checkApiHealth,
  retry: false,
})

const requiredMinutes = computed<number>(
  () => authStore.user?.internship_profile?.required_minutes ?? 30000,
)
</script>

<template>
  <div class="space-y-8">
    <section class="space-y-2">
      <p class="font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Overview · {{ authStore.user?.internship_profile?.role_title || 'Developer Intern' }}
      </p>
      <h1 class="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
        Welcome back, {{ authStore.user?.name || 'Intern' }}.
      </h1>
      <p class="max-w-2xl text-sm text-muted-foreground">
        Press <kbd class="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-xs">Ctrl K</kbd>
        anytime to jump across OJT logs, standups, and offline notes.
      </p>
    </section>

    <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <article class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted-foreground">Laravel API Health</span>
          <button
            type="button"
            class="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            aria-label="Refresh API health"
            @click="healthQuery.refetch()"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': healthQuery.isFetching.value }" />
          </button>
        </div>

        <div class="flex items-center gap-2">
          <span
            class="h-2 w-2 rounded-full"
            :class="healthQuery.data.value?.ok ? 'bg-status-synced' : 'bg-status-pending'"
          />
          <span class="font-heading text-base font-semibold">
            {{
              healthQuery.isPending.value
                ? 'Checking...'
                : healthQuery.data.value?.ok
                  ? 'Connected'
                  : 'Offline / Standby'
            }}
          </span>
        </div>

        <p class="font-mono text-xs text-muted-foreground tabular-nums">
          {{
            healthQuery.data.value?.ok
              ? `PostgreSQL: ${healthQuery.data.value.data.database}`
              : 'GET /api/v1/health'
          }}
        </p>
      </article>

      <article class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted-foreground">Offline Sync Engine</span>
          <Database class="h-4 w-4 text-muted-foreground" />
        </div>

        <div class="flex items-center gap-2">
          <span
            class="h-2 w-2 rounded-full"
            :class="syncStore.isOnline ? 'bg-status-synced' : 'bg-status-pending'"
          />
          <span class="font-heading text-base font-semibold">
            {{ syncStore.isSyncing ? 'Syncing...' : syncStore.isOnline ? 'Online Ready' : 'Offline Mode' }}
          </span>
        </div>

        <p class="font-mono text-xs text-muted-foreground tabular-nums">
          Outbox queue: {{ syncStore.pendingCount }} pending
        </p>
      </article>

      <article class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted-foreground">OJT Target Goal</span>
          <CheckCircle2 class="h-4 w-4 text-muted-foreground" />
        </div>

        <div class="font-mono text-base font-semibold tabular-nums">
          {{ formatDurationMinutes(0) }} / {{ formatDurationMinutes(requiredMinutes) }}
        </div>

        <p class="text-xs text-muted-foreground">
          Timezone: {{ authStore.user?.internship_profile?.timezone || 'Asia/Manila' }}
        </p>
      </article>
    </section>
  </div>
</template>
