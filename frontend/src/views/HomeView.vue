<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { CheckCircle2, Database, RefreshCw, Wifi, WifiOff } from 'lucide-vue-next'
import ThemeSwitcher from '@/components/shared/ThemeSwitcher.vue'
import { keiroDb } from '@/db/keiro-db'
import { checkApiHealth } from '@/lib/api-client'
import { formatDurationMinutes } from '@/lib/duration'

const isOnline = ref<boolean>(navigator.onLine)
const indexedDbReady = ref<boolean>(false)
const pendingMutations = ref<number>(0)

const healthQuery = useQuery({
  queryKey: ['system', 'health'],
  queryFn: checkApiHealth,
  retry: false,
})

async function inspectOfflineDb(): Promise<void> {
  try {
    await keiroDb.open()
    pendingMutations.value = await keiroDb.sync_queue.count()
    indexedDbReady.value = true
  } catch {
    indexedDbReady.value = false
  }
}

onMounted(() => {
  void inspectOfflineDb()
  window.addEventListener('online', () => {
    isOnline.value = true
    void healthQuery.refetch()
  })
  window.addEventListener('offline', () => {
    isOnline.value = false
  })
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground keiro-dot-grid flex flex-col">
    <header class="border-b border-border bg-background/90 backdrop-blur-xs">
      <div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <div class="flex items-center gap-3">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card font-heading text-sm font-bold"
          >
            K
          </div>
          <div>
            <p class="font-heading text-sm font-semibold leading-none tracking-tight">Keiro</p>
            <p class="mt-1 text-xs text-muted-foreground">Internship &amp; Developer Fieldbook</p>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground"
          >
            <Wifi v-if="isOnline" class="h-3.5 w-3.5 text-status-synced" />
            <WifiOff v-else class="h-3.5 w-3.5 text-status-pending" />
            {{ isOnline ? 'Online' : 'Offline' }}
          </span>
          <ThemeSwitcher />
        </div>
      </div>
    </header>

    <main class="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6">
      <section class="space-y-3">
        <p class="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Phase 1 · Foundation Ready
        </p>
        <h1 class="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          Offline-first workspace for your internship path.
        </h1>
        <p class="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Built with Laravel 12, Vue 3, Tailwind CSS v4, shadcn-vue (Reka UI), IndexedDB, and
          PostgreSQL 16 — engineered for mobile, iPad, laptop, and desktop.
        </p>
      </section>

      <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <!-- API Health -->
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
              :class="
                healthQuery.data.value?.ok
                  ? 'bg-status-synced'
                  : 'bg-status-pending'
              "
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

        <!-- IndexedDB Offline Store -->
        <article class="rounded-xl border border-border bg-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-muted-foreground">Local IndexedDB</span>
            <Database class="h-4 w-4 text-muted-foreground" />
          </div>

          <div class="flex items-center gap-2">
            <span
              class="h-2 w-2 rounded-full"
              :class="indexedDbReady ? 'bg-status-synced' : 'bg-status-error'"
            />
            <span class="font-heading text-base font-semibold">
              {{ indexedDbReady ? 'Dexie Ready' : 'Initializing' }}
            </span>
          </div>

          <p class="font-mono text-xs text-muted-foreground tabular-nums">
            Outbox queue: {{ pendingMutations }} pending
          </p>
        </article>

        <!-- Target Hours Preview -->
        <article class="rounded-xl border border-border bg-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-muted-foreground">Duration Engine</span>
            <CheckCircle2 class="h-4 w-4 text-muted-foreground" />
          </div>

          <div class="font-mono text-base font-semibold tabular-nums">
            {{ formatDurationMinutes(0) }} / {{ formatDurationMinutes(30000) }}
          </div>

          <p class="text-xs text-muted-foreground">
            Integer-minute UTC math · Zero float drift
          </p>
        </article>
      </section>
    </main>
  </div>
</template>
