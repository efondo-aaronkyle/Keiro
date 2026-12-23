<script setup lang="ts">
import { CheckSquare, Copy, Download, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import EmptyState from '@/components/shared/EmptyState.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import type { LocalStandupEntry } from '@/db/keiro-db'
import { standupRepo } from '@/db/repositories'
import { downloadStandupMarkdown, formatStandupForClipboard } from '@/lib/reports'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

const authStore = useAuthStore()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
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

const deleteTargetId = ref<string | null>(null)
const deleteDialogOpen = computed<boolean>({
  get: () => deleteTargetId.value !== null,
  set: (val) => {
    if (!val) deleteTargetId.value = null
  },
})

async function loadEntries(): Promise<void> {
  loading.value = true
  entries.value = await standupRepo.listActive()
  loading.value = false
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
    toast.error('Unable to export Markdown report.')
  }
}

async function confirmDelete(): Promise<void> {
  if (!deleteTargetId.value) return
  await standupRepo.softDelete(deleteTargetId.value)
  deleteTargetId.value = null
  toast.success('Standup deleted.')
  await loadEntries()
  void syncStore.syncNow()
}

onMounted(() => {
  void loadEntries()
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Daily Standups"
      subtitle="Capture Yesterday, Today, and Blockers offline — copy or export to Markdown anytime."
    >
      <template #actions>
        <Button
          type="button"
          variant="outline"
          size="sm"
          :disabled="exporting"
          class="cursor-pointer"
          @click="handleExportMarkdownFile"
        >
          <Download class="h-3.5 w-3.5" />
          {{ exporting ? 'Exporting...' : 'Export .md' }}
        </Button>
      </template>
    </PageHeader>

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
          <Label for="std-yesterday" class="text-xs text-muted-foreground">Yesterday</Label>
          <Textarea
            id="std-yesterday"
            v-model="yesterday"
            rows="3"
            placeholder="What did you ship or learn?"
            class="bg-background text-sm"
          />
        </div>
        <div class="space-y-1.5">
          <Label for="std-today" class="text-xs text-muted-foreground">Today</Label>
          <Textarea
            id="std-today"
            v-model="today"
            rows="3"
            placeholder="What is your top priority today?"
            class="bg-background text-sm"
          />
        </div>
        <div class="space-y-1.5">
          <Label for="std-blockers" class="text-xs text-muted-foreground">Blockers</Label>
          <Textarea
            id="std-blockers"
            v-model="blockers"
            rows="3"
            placeholder="None, or waiting on PR review..."
            class="bg-background text-sm"
          />
        </div>
      </div>

      <div class="flex justify-end">
        <Button type="submit" size="sm" class="cursor-pointer">Save Standup</Button>
      </div>
    </form>

    <!-- Exact-Position Standup Feed Skeleton -->
    <div v-if="loading" class="space-y-3" aria-label="Loading standups">
      <article
        v-for="idx in 2"
        :key="idx"
        class="rounded-xl border border-border bg-card p-5 space-y-4"
      >
        <div class="flex items-center justify-between border-b border-border pb-3">
          <Skeleton class="h-4 w-28" />
          <div class="flex items-center gap-2">
            <Skeleton class="h-7 w-20 rounded-md" />
            <Skeleton class="h-7 w-7 rounded-md" />
          </div>
        </div>
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div v-for="col in 3" :key="col" class="space-y-2">
            <Skeleton class="h-3 w-16" />
            <Skeleton class="h-3.5 w-full" />
            <Skeleton class="h-3.5 w-2/3" />
          </div>
        </div>
      </article>
    </div>

    <!-- Standup Feed -->
    <div v-else v-auto-animate class="space-y-3">
      <article
        v-for="entry in entries"
        :key="entry.id"
        class="rounded-xl border border-border bg-card p-5 space-y-4"
      >
        <div class="flex items-center justify-between gap-2 border-b border-border pb-3">
          <span class="font-mono text-sm font-semibold tabular-nums">{{ entry.entry_date }}</span>
          <div class="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              @click="handleCopyMarkdown(entry)"
            >
              <Copy class="h-3 w-3" />
              Copy MD
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Delete standup"
              class="text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
              @click="deleteTargetId = entry.id"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </Button>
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

      <EmptyState
        v-if="entries.length === 0"
        title="No standups logged yet"
        description="Write your first daily update above — it saves instantly offline and syncs on reconnect."
      >
        <template #icon><CheckSquare class="h-4 w-4" /></template>
      </EmptyState>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete standup entry?"
      description="This standup log will be removed locally and soft-deleted across your synced devices."
      confirm-label="Delete Standup"
      @confirm="confirmDelete"
    />
  </BlurFade>
</template>
