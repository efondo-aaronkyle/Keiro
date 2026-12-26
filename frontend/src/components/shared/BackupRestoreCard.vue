<script setup lang="ts">
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileJson,
  HardDriveDownload,
  Loader2,
  Upload,
} from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import CountUp from '@/components/motion/CountUp.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  applyLocalBackupRestore,
  buildLocalBackupSnapshot,
  downloadBackupFile,
  parseAndValidateBackupJson,
  previewLocalBackupMerge,
  type BackupEntityCounts,
  type BackupMergePreview,
  type EntityMergeStats,
  type KeiroBackupV1,
} from '@/lib/backup'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

const LAST_BACKUP_STORAGE_KEY = 'keiro.last_backup_at.v1'

const emit = defineEmits<{
  (e: 'restored'): void
}>()

const authStore = useAuthStore()
const syncStore = useSyncStore()

const loadingCounts = ref<boolean>(true)
const exporting = ref<boolean>(false)
const justExported = ref<boolean>(false)
const restoring = ref<boolean>(false)
const lastBackupAt = ref<string | null>(null)
const counts = ref<BackupEntityCounts>({
  shifts: 0,
  tasks: 0,
  standups: 0,
  notes: 0,
  hasProfile: false,
})

// Restore dialog state
const restoreDialogOpen = ref<boolean>(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragOver = ref<boolean>(false)
const readingFile = ref<boolean>(false)
const selectedFileName = ref<string>('')
const selectedFileSizeBytes = ref<number>(0)
const fileSelectionKey = ref<number>(0)
const parseError = ref<string>('')
const parsedBackup = ref<KeiroBackupV1 | null>(null)
const mergePreview = ref<BackupMergePreview | null>(null)
const includeProfileSettings = ref<boolean>(true)

const timezone = computed<string>(
  () => authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)
const todayStr = computed<string>(() => getWorkDateInTimezone(new Date(), timezone.value))

const totalLocalRecords = computed<number>(
  () => counts.value.shifts + counts.value.tasks + counts.value.standups + counts.value.notes,
)

function readLastBackupAt(): string | null {
  if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
    return null
  }
  return localStorage.getItem(LAST_BACKUP_STORAGE_KEY)
}

function saveLastBackupAt(iso: string): void {
  lastBackupAt.value = iso
  if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
    localStorage.setItem(LAST_BACKUP_STORAGE_KEY, iso)
  }
}

function formatDateTimeLabel(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

const lastBackupLabel = computed<string>(() => {
  if (!lastBackupAt.value) return 'No backup downloaded yet'
  return `Last backup: ${formatDateTimeLabel(lastBackupAt.value)}`
})

const formattedExportDate = computed<string>(() => {
  if (!mergePreview.value) return ''
  return formatDateTimeLabel(mergePreview.value.exportedAt)
})

const previewRows = computed<Array<{ label: string; stats: EntityMergeStats }>>(() => {
  if (!mergePreview.value) return []
  return [
    { label: 'Shifts', stats: mergePreview.value.shifts },
    { label: 'Tasks', stats: mergePreview.value.tasks },
    { label: 'Standups', stats: mergePreview.value.standups },
    { label: 'Notes', stats: mergePreview.value.notes },
  ]
})

const canConfirmRestore = computed<boolean>(() => {
  if (!parsedBackup.value || !mergePreview.value || restoring.value || readingFile.value) {
    return false
  }
  return (
    mergePreview.value.totalToApply > 0 ||
    (includeProfileSettings.value && mergePreview.value.hasProfile)
  )
})

const restoreButtonLabel = computed<string>(() => {
  if (restoring.value) return 'Restoring...'
  if (!mergePreview.value) return 'Restore Backup'
  if (mergePreview.value.totalToApply > 0) {
    return `Restore ${pluralize(mergePreview.value.totalToApply, 'Record', 'Records')}`
  }
  if (includeProfileSettings.value && mergePreview.value.hasProfile) {
    return 'Restore Settings Only'
  }
  return 'Already Up to Date'
})

async function loadLocalCounts(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loadingCounts.value = true
  }
  const snapshot = await buildLocalBackupSnapshot(null)
  counts.value = snapshot.counts
  loadingCounts.value = false
}

async function handleExportBackup(): Promise<void> {
  exporting.value = true
  try {
    const accountHint = authStore.user
      ? { name: authStore.user.name, email: authStore.user.email }
      : null
    const snapshot = await buildLocalBackupSnapshot(accountHint)
    counts.value = snapshot.counts
    downloadBackupFile(snapshot.backup, todayStr.value)
    saveLastBackupAt(snapshot.backup.exported_at)

    justExported.value = true
    window.setTimeout(() => {
      justExported.value = false
    }, 1800)

    const c = snapshot.counts
    toast.success(
      `Backup saved (${pluralize(c.shifts, 'shift', 'shifts')}, ${pluralize(c.tasks, 'task', 'tasks')}, ${pluralize(c.standups, 'standup', 'standups')}, ${pluralize(c.notes, 'note', 'notes')}).`,
      { id: 'backup-export' },
    )
  } finally {
    exporting.value = false
  }
}

function resetRestoreState(): void {
  selectedFileName.value = ''
  selectedFileSizeBytes.value = 0
  readingFile.value = false
  parseError.value = ''
  parsedBackup.value = null
  mergePreview.value = null
  includeProfileSettings.value = true
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

function openRestoreDialog(): void {
  resetRestoreState()
  restoreDialogOpen.value = true
}

function triggerFilePicker(): void {
  fileInputRef.value?.click()
}

/**
 * Reads, validates, and computes the merge plan before committing UI state
 * atomically in one tick — eliminating dialog double-jump / re-centering stutter.
 */
async function inspectBackupFile(file: File): Promise<void> {
  readingFile.value = true
  try {
    if (file.size > 15 * 1024 * 1024) {
      selectedFileName.value = file.name
      selectedFileSizeBytes.value = file.size
      parseError.value = 'This file is too large (max 15 MB). Please pick a Keiro backup file.'
      parsedBackup.value = null
      mergePreview.value = null
      fileSelectionKey.value += 1
      return
    }

    const rawText = await file.text()
    const parsed = parseAndValidateBackupJson(rawText)

    if (!parsed.ok) {
      selectedFileName.value = file.name
      selectedFileSizeBytes.value = file.size
      parseError.value = parsed.error
      parsedBackup.value = null
      mergePreview.value = null
      fileSelectionKey.value += 1
      return
    }

    const nextPreview = await previewLocalBackupMerge(parsed.backup)

    // Atomic single-tick UI swap (dropzone -> file bar + preview)
    selectedFileName.value = file.name
    selectedFileSizeBytes.value = file.size
    parseError.value = ''
    parsedBackup.value = parsed.backup
    mergePreview.value = nextPreview
    includeProfileSettings.value = parsed.counts.hasProfile
    fileSelectionKey.value += 1
  } finally {
    readingFile.value = false
  }
}

async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement | null
  const file = input?.files?.[0]
  if (!file) return
  await inspectBackupFile(file)
}

async function handleDropFile(event: DragEvent): Promise<void> {
  event.preventDefault()
  isDragOver.value = false
  const file = event.dataTransfer?.files?.[0]
  if (!file) return
  await inspectBackupFile(file)
}

async function handleConfirmRestore(): Promise<void> {
  if (!parsedBackup.value) return
  restoring.value = true
  try {
    const result = await applyLocalBackupRestore(
      parsedBackup.value,
      includeProfileSettings.value,
    )

    // Close dialog smoothly before updating underlying Settings state in place
    restoreDialogOpen.value = false
    await new Promise((resolve) => setTimeout(resolve, 160))

    await loadLocalCounts(false)
    emit('restored')
    void syncStore.syncNow()

    if (result.totalRestored > 0) {
      toast.success(
        `Restored ${pluralize(result.totalRestored, 'record', 'records')}${
          result.totalSkipped > 0 ? ` (${result.totalSkipped} already saved)` : ''
        }.`,
        { id: 'backup-restore' },
      )
    } else if (result.profileUpdated) {
      toast.success('Internship settings restored from backup.', { id: 'backup-restore' })
    } else {
      toast.info('Everything in this backup is already on this device.', { id: 'backup-restore' })
    }
  } finally {
    restoring.value = false
  }
}

function statsChangeLabel(stats: EntityMergeStats): string {
  const parts: string[] = []
  if (stats.newItems > 0) parts.push(`+${stats.newItems} new`)
  if (stats.updatedItems > 0) parts.push(`${stats.updatedItems} updated`)
  if (parts.length === 0) {
    return stats.incoming > 0 ? 'Already saved' : 'None in file'
  }
  return parts.join(' · ')
}

onMounted(() => {
  lastBackupAt.value = readLastBackupAt()
  void loadLocalCounts(true)
})
</script>

<template>
  <section class="rounded-xl border border-border bg-card p-5 space-y-4">
    <div class="flex items-start gap-2.5 border-b border-border pb-3.5">
      <div class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
        <HardDriveDownload class="size-4" />
      </div>
      <div class="space-y-0.5">
        <h2 class="font-heading text-sm font-semibold">Backup &amp; Restore</h2>
        <p class="text-xs text-muted-foreground">
          Download a safe copy of your internship records offline, or restore them from a previous backup file.
        </p>
      </div>
    </div>

    <!-- Live Local Snapshot Strip -->
    <div
      v-if="loadingCounts"
      class="grid grid-cols-2 gap-3 border-b border-border/70 pb-4 sm:grid-cols-4"
      aria-label="Loading saved data counts"
    >
      <div v-for="idx in 4" :key="idx" class="space-y-1">
        <Skeleton class="h-3 w-14" />
        <Skeleton class="h-5 w-10" />
      </div>
    </div>

    <div
      v-else
      class="grid grid-cols-2 gap-3 border-b border-border/70 pb-4 sm:grid-cols-4 sm:divide-x sm:divide-border/70"
    >
      <div class="space-y-0.5">
        <p class="text-[11px] text-muted-foreground">Shifts</p>
        <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
          <CountUp :to="counts.shifts" />
        </p>
      </div>
      <div class="space-y-0.5 sm:pl-3">
        <p class="text-[11px] text-muted-foreground">Tasks</p>
        <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
          <CountUp :to="counts.tasks" />
        </p>
      </div>
      <div class="space-y-0.5 sm:pl-3">
        <p class="text-[11px] text-muted-foreground">Standups</p>
        <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
          <CountUp :to="counts.standups" />
        </p>
      </div>
      <div class="space-y-0.5 sm:pl-3">
        <p class="text-[11px] text-muted-foreground">Notes</p>
        <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
          <CountUp :to="counts.notes" />
        </p>
      </div>
    </div>

    <!-- Status & Actions -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-0.5">
        <p class="text-xs text-foreground/90">
          {{
            totalLocalRecords === 0
              ? 'No entries saved yet — you can still back up your settings.'
              : `${pluralize(totalLocalRecords, 'record', 'records')} saved on this device.`
          }}
        </p>
        <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
          {{ lastBackupLabel }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          :disabled="exporting"
          class="cursor-pointer active:scale-[0.98]"
          @click="handleExportBackup"
        >
          <Loader2 v-if="exporting" class="h-3.5 w-3.5 animate-spin" />
          <Check v-else-if="justExported" class="h-3.5 w-3.5 text-status-synced" />
          <Download v-else class="h-3.5 w-3.5" />
          {{ exporting ? 'Preparing...' : justExported ? 'Downloaded' : 'Download Backup' }}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          class="cursor-pointer active:scale-[0.98]"
          @click="openRestoreDialog"
        >
          <Upload class="h-3.5 w-3.5" />
          Restore from Backup
        </Button>
      </div>
    </div>

    <!-- Restore Backup Preview Dialog -->
    <Dialog v-model:open="restoreDialogOpen">
      <DialogContent class="sm:max-w-lg border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle class="font-heading text-base font-semibold">
            Restore from Backup
          </DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            Pick a Keiro backup file to see what will be added before restoring.
          </DialogDescription>
        </DialogHeader>

        <input
          ref="fileInputRef"
          type="file"
          accept=".json,application/json"
          aria-label="Choose Keiro backup JSON file"
          class="sr-only"
          @change="handleFileChange"
        />

        <!-- Smooth Cross-Fade Transition between Empty Dropzone and Loaded File Preview -->
        <Transition name="keiro-page" mode="out-in">
          <!-- State 1: Initial Drag-and-Drop / Click Zone -->
          <div
            v-if="!selectedFileName"
            key="dropzone"
            class="flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-8 text-center transition-[border-color,background-color,transform] duration-150 cursor-pointer"
            :class="
              isDragOver
                ? 'border-foreground/55 bg-accent/30 scale-[1.01]'
                : 'border-border bg-background/70 hover:border-border-hover hover:bg-background'
            "
            @click="triggerFilePicker"
            @dragover.prevent="isDragOver = true"
            @dragleave="isDragOver = false"
            @drop="handleDropFile"
          >
            <Loader2 v-if="readingFile" class="mb-2 h-5 w-5 animate-spin text-muted-foreground" />
            <FileJson v-else class="mb-2 h-5 w-5 text-muted-foreground" />
            <p class="text-xs font-medium text-foreground">
              {{
                readingFile
                  ? 'Reading backup file...'
                  : isDragOver
                    ? 'Drop your backup file here'
                    : 'Click to choose a backup file, or drag it here'
              }}
            </p>
            <p class="mt-1 text-[11px] text-muted-foreground">
              Works offline · Won't duplicate existing entries
            </p>
          </div>

          <!-- State 2: Loaded File Bar + Staggered Preview / Error -->
          <motion.div
            v-else
            :key="`loaded-${fileSelectionKey}`"
            :initial="{ opacity: 0, y: 6 }"
            :animate="{ opacity: 1, y: 0 }"
            :transition="{ duration: 0.18, ease: 'easeOut' }"
            class="space-y-3.5"
          >
            <div
              class="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors"
              :class="
                isDragOver
                  ? 'border-foreground/50 bg-accent/30'
                  : 'border-border bg-background/85'
              "
              @dragover.prevent="isDragOver = true"
              @dragleave="isDragOver = false"
              @drop="handleDropFile"
            >
              <div class="flex min-w-0 items-center gap-2.5">
                <FileJson class="h-4 w-4 shrink-0 text-muted-foreground" />
                <div class="min-w-0">
                  <p class="truncate text-xs font-medium text-foreground">
                    {{ selectedFileName }}
                  </p>
                  <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {{ formatFileSize(selectedFileSizeBytes) }}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                class="h-7 shrink-0 px-2.5 text-xs cursor-pointer"
                @click="triggerFilePicker"
              >
                Change file
              </Button>
            </div>

            <!-- Validation Error -->
            <div
              v-if="parseError"
              role="alert"
              class="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ parseError }}</span>
            </div>

            <!-- Validated Merge Preview -->
            <div
              v-else-if="mergePreview"
              class="space-y-3 rounded-lg border border-border bg-background/85 p-4"
              aria-label="Backup restore preview"
            >
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                <span class="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <CheckCircle2 class="h-3.5 w-3.5 text-status-synced" />
                  Valid Keiro backup
                </span>
                <span class="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {{ formattedExportDate }}
                </span>
              </div>

              <div class="divide-y divide-border/60">
                <motion.div
                  v-for="(row, idx) in previewRows"
                  :key="row.label"
                  :initial="{ opacity: 0, x: -4 }"
                  :animate="{ opacity: 1, x: 0 }"
                  :transition="{ duration: 0.16, delay: idx * 0.03, ease: 'easeOut' }"
                  class="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  <span class="text-foreground">{{ row.label }}</span>
                  <div class="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                    <span class="text-muted-foreground">{{ row.stats.incoming }} in file</span>
                    <Badge
                      :variant="row.stats.newItems + row.stats.updatedItems > 0 ? 'secondary' : 'outline'"
                      class="text-[10px]"
                    >
                      {{ statsChangeLabel(row.stats) }}
                    </Badge>
                  </div>
                </motion.div>
              </div>

              <div
                v-if="mergePreview.hasProfile"
                class="flex items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs"
              >
                <label
                  for="restore-include-profile"
                  class="flex items-center gap-2 text-muted-foreground cursor-pointer select-none"
                >
                  <Checkbox
                    id="restore-include-profile"
                    :model-value="includeProfileSettings"
                    class="cursor-pointer"
                    @update:model-value="(val) => { includeProfileSettings = val === true }"
                  />
                  <span>Also restore company, role &amp; schedule settings</span>
                </label>
              </div>

              <p class="text-[11px] text-muted-foreground leading-relaxed">
                Already-saved entries are skipped automatically — nothing gets duplicated.
              </p>
            </div>
          </motion.div>
        </Transition>

        <DialogFooter class="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="restoring"
            class="cursor-pointer"
            @click="restoreDialogOpen = false"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            :disabled="!canConfirmRestore"
            class="cursor-pointer active:scale-[0.98]"
            @click="handleConfirmRestore"
          >
            <Loader2 v-if="restoring" class="h-3.5 w-3.5 animate-spin" />
            {{ restoreButtonLabel }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>
