<script setup lang="ts">
import { Copy, Download, Trash2 } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import type { LocalStandupEntry } from '@/db/keiro-db'
import { standupRepo } from '@/db/repositories'
import { downloadStandupMarkdown, formatStandupForClipboard } from '@/lib/reports'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

const authStore = useAuthStore()
const syncStore = useSyncStore()

const entries = ref<LocalStandupEntry[]>([])
const todayStr = getWorkDateInTimezone(
  new Date(),
  authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)

const entryDate = ref<string>(todayStr)
const yesterday = ref<string>('')
const today = ref<string>('')
const blockers = ref<string>('')
const exporting = ref<boolean>(false)

async function loadEntries(): Promise<void> {
  entries.value = await standupRepo.listActive()
}

async function handleSave(): Promise<void> {
  if (!yesterday.value.trim() && !today.value.trim()) {
    toast.error('Add at least Yesterday or Today notes.')
    return
  }

  const existing = entries.value.find((e) => e.entry_date === entryDate.value)

  await standupRepo.upsert({
    id: existing?.id ?? crypto.randomUUID(),
    entry_date: entryDate.value,
    yesterday: yesterday.value.trim(),
    today: today.value.trim(),
    blockers: blockers.value.trim(),
    client_updated_at: new Date().toISOString(),
    deleted_at: null,
  })

  yesterday.value = ''
  today.value = ''
  blockers.value = ''
  toast.success('Standup saved locally.')
  await loadEntries()
  void syncStore.syncNow()
}

async function handleCopyMarkdown(entry: LocalStandupEntry): Promise<void> {
  await navigator.clipboard.writeText(formatStandupForClipboard(entry))
  toast.success('Copied Markdown standup to clipboard.')
}

async function handleExportMarkdownFile(): Promise<void> {
  if (!syncStore.isOnline) {
    toast.error('Reconnect online to download the weekly Markdown report.')
    return
  }

  exporting.value = true
  await syncStore.syncNow()
  const ok = await downloadStandupMarkdown(`${todayStr.slice(0, 8)}01`, todayStr)
  exporting.value = false

  if (ok) {
    toast.success('Standup Markdown exported.')
  } else {
    toast.error('Export failed — verify MarkdownStandupExporter is implemented.')
  }
}

async function handleDelete(id: string): Promise<void> {
  await standupRepo.softDelete(id)
  toast.success('Standup deleted.')
  await loadEntries()
  void syncStore.syncNow()
}

onMounted(() => {
  void loadEntries()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1">
        <h1 class="font-heading text-2xl font-semibold tracking-tight">Daily Standups</h1>
        <p class="text-sm text-muted-foreground">
          Capture Yesterday, Today, and Blockers offline — copy or export to Markdown anytime.
        </p>
      </div>

      <button
        type="button"
        :disabled="exporting"
        class="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50 cursor-pointer"
        @click="handleExportMarkdownFile"
      >
        <Download class="h-3.5 w-3.5" />
        {{ exporting ? 'Exporting...' : 'Export .md' }}
      </button>
    </div>

    <!-- Capture Form -->
    <form class="rounded-xl border border-border bg-card p-5 space-y-4" @submit.prevent="handleSave">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-heading text-sm font-semibold">New / Update Standup</h2>
        <input
          v-model="entryDate"
          type="date"
          aria-label="Standup date"
          class="rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs text-foreground"
        />
      </div>

      <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div class="space-y-1.5">
          <label for="std-yesterday" class="block text-xs font-medium text-muted-foreground">
            Yesterday
          </label>
          <textarea
            id="std-yesterday"
            v-model="yesterday"
            rows="3"
            placeholder="What did you ship or learn?"
            class="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <div class="space-y-1.5">
          <label for="std-today" class="block text-xs font-medium text-muted-foreground">
            Today
          </label>
          <textarea
            id="std-today"
            v-model="today"
            rows="3"
            placeholder="What is your top priority today?"
            class="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <div class="space-y-1.5">
          <label for="std-blockers" class="block text-xs font-medium text-muted-foreground">
            Blockers
          </label>
          <textarea
            id="std-blockers"
            v-model="blockers"
            rows="3"
            placeholder="None, or waiting on PR review..."
            class="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <div class="flex justify-end">
        <button
          type="submit"
          class="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer"
        >
          Save Standup
        </button>
      </div>
    </form>

    <!-- Standup Feed -->
    <div v-auto-animate class="space-y-3">
      <article
        v-for="entry in entries"
        :key="entry.id"
        class="rounded-xl border border-border bg-card p-5 space-y-4"
      >
        <div class="flex items-center justify-between gap-2 border-b border-border pb-3">
          <span class="font-mono text-sm font-semibold tabular-nums">{{ entry.entry_date }}</span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              @click="handleCopyMarkdown(entry)"
            >
              <Copy class="h-3 w-3" />
              Copy MD
            </button>
            <button
              type="button"
              aria-label="Delete standup"
              class="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive cursor-pointer"
              @click="handleDelete(entry.id)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
          <div class="space-y-1">
            <p class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Yesterday</p>
            <p class="whitespace-pre-line text-foreground">{{ entry.yesterday || '—' }}</p>
          </div>
          <div class="space-y-1">
            <p class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Today</p>
            <p class="whitespace-pre-line text-foreground">{{ entry.today || '—' }}</p>
          </div>
          <div class="space-y-1">
            <p class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Blockers</p>
            <p class="whitespace-pre-line text-muted-foreground">{{ entry.blockers || 'None' }}</p>
          </div>
        </div>
      </article>

      <div
        v-if="entries.length === 0"
        class="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground"
      >
        No standups logged yet. Write your first entry above — it saves instantly even offline.
      </div>
    </div>
  </div>
</template>
