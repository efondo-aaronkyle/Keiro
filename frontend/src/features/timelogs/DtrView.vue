<script setup lang="ts">
import type { ColumnDef } from '@tanstack/vue-table'
import { Clock, Download, Pencil, Play, Plus, Square, Trash2 } from 'lucide-vue-next'
import { computed, h, onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import DataTable from '@/components/shared/DataTable.vue'
import EmptyState from '@/components/shared/EmptyState.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import type { LocalTimeLog } from '@/db/keiro-db'
import { timeLogRepo } from '@/db/repositories'
import { calculateOjtCompletionPercent, formatDurationMinutes } from '@/lib/duration'
import { downloadDtrPdf } from '@/lib/reports'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone, useTimerStore } from '@/stores/timer'

const authStore = useAuthStore()
const syncStore = useSyncStore()
const timerStore = useTimerStore()

const logs = ref<LocalTimeLog[]>([])
const loading = ref<boolean>(true)
const exporting = ref<boolean>(false)
const showManualForm = ref<boolean>(false)

// Delete confirmation dialog state
const deleteTargetId = ref<string | null>(null)
const deleteDialogOpen = computed<boolean>({
  get: () => deleteTargetId.value !== null,
  set: (val) => {
    if (!val) deleteTargetId.value = null
  },
})

// Edit shift dialog state
const editDialogOpen = ref<boolean>(false)
const editingLog = ref<LocalTimeLog | null>(null)
const editBreak = ref<number>(60)
const editSummary = ref<string>('')

// Clock-out form inputs
const clockOutSummary = ref<string>('')
const clockOutBreak = ref<number>(60)

// Manual shift inputs
const todayStr = getWorkDateInTimezone(
  new Date(),
  authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)
const manualDate = ref<string>(todayStr)
const manualIn = ref<string>('09:00')
const manualOut = ref<string>('18:00')
const manualBreak = ref<number>(authStore.user?.internship_profile?.default_break_minutes ?? 60)
const manualSummary = ref<string>('')

// Export range
const exportFrom = ref<string>(`${todayStr.slice(0, 8)}01`)
const exportTo = ref<string>(todayStr)

const timezone = computed<string>(
  () => authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)
const requiredMinutes = computed<number>(
  () => authStore.user?.internship_profile?.required_minutes ?? 30000,
)
const completedMinutes = computed<number>(() =>
  logs.value.reduce((sum, item) => sum + item.duration_minutes, 0),
)
const remainingMinutes = computed<number>(() =>
  Math.max(0, requiredMinutes.value - completedMinutes.value),
)
const completionPercent = computed<number>(() =>
  calculateOjtCompletionPercent(completedMinutes.value, requiredMinutes.value),
)

function formatLocalTime(iso: string | null): string {
  if (!iso) return 'Active'
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

function openEditDialog(log: LocalTimeLog): void {
  editingLog.value = log
  editBreak.value = log.break_minutes
  editSummary.value = log.summary_note
  editDialogOpen.value = true
}

const columns: ColumnDef<LocalTimeLog, unknown>[] = [
  {
    accessorKey: 'work_date',
    header: 'Date',
    cell: ({ row }) =>
      h('span', { class: 'whitespace-nowrap font-mono tabular-nums' }, row.original.work_date),
  },
  {
    id: 'window',
    header: 'In / Out',
    enableSorting: false,
    cell: ({ row }) =>
      h(
        'span',
        { class: 'whitespace-nowrap font-mono text-muted-foreground tabular-nums' },
        `${formatLocalTime(row.original.clock_in_at)} – ${formatLocalTime(row.original.clock_out_at)}`,
      ),
  },
  {
    accessorKey: 'break_minutes',
    header: 'Break',
    cell: ({ row }) =>
      h(
        'span',
        { class: 'whitespace-nowrap font-mono text-muted-foreground tabular-nums' },
        `${row.original.break_minutes}m`,
      ),
  },
  {
    accessorKey: 'duration_minutes',
    header: 'Net',
    cell: ({ row }) =>
      h(
        'span',
        { class: 'whitespace-nowrap font-mono font-semibold tabular-nums' },
        row.original.clock_out_at ? formatDurationMinutes(row.original.duration_minutes) : 'Running',
      ),
  },
  {
    accessorKey: 'summary_note',
    header: 'Accomplishment',
    enableSorting: false,
    cell: ({ row }) =>
      h('span', { class: 'block min-w-[180px] text-foreground' }, row.original.summary_note || '—'),
  },
  {
    id: 'actions',
    header: () => h('span', { class: 'block text-right' }, 'Actions'),
    enableSorting: false,
    cell: ({ row }) =>
      h('div', { class: 'flex justify-end gap-1' }, [
        h(
          Button,
          {
            type: 'button',
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': 'Edit shift',
            class: 'text-muted-foreground hover:text-foreground cursor-pointer',
            onClick: () => openEditDialog(row.original),
          },
          () => h(Pencil, { class: 'h-3.5 w-3.5' }),
        ),
        h(
          Button,
          {
            type: 'button',
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': 'Delete shift',
            class: 'text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer',
            onClick: () => {
              deleteTargetId.value = row.original.id
            },
          },
          () => h(Trash2, { class: 'h-3.5 w-3.5' }),
        ),
      ]),
  },
]

async function loadLogs(): Promise<void> {
  loading.value = true
  logs.value = await timeLogRepo.listActive()
  await timerStore.hydrateActiveShift()
  clockOutBreak.value =
    timerStore.activeShift?.break_minutes ??
    authStore.user?.internship_profile?.default_break_minutes ??
    60
  loading.value = false
}

async function handleClockIn(): Promise<void> {
  await timerStore.clockIn(
    timezone.value,
    authStore.user?.internship_profile?.default_break_minutes ?? 60,
  )
  toast.success('Clocked in. Shift timer running.')
  await loadLogs()
}

async function handleClockOut(): Promise<void> {
  await timerStore.clockOut(clockOutSummary.value, clockOutBreak.value)
  clockOutSummary.value = ''
  toast.success('Shift logged to DTR.')
  await loadLogs()
}

async function handleAddManualShift(): Promise<void> {
  const inDate = new Date(`${manualDate.value}T${manualIn.value}:00`)
  const outDate = new Date(`${manualDate.value}T${manualOut.value}:00`)

  if (Number.isNaN(inDate.getTime()) || Number.isNaN(outDate.getTime()) || outDate <= inDate) {
    toast.error('Clock-out time must be strictly after clock-in time.')
    return
  }

  const grossMinutes = Math.floor((outDate.getTime() - inDate.getTime()) / 60000)
  const breakMins = Math.max(0, Number(manualBreak.value) || 0)
  const netMinutes = Math.max(0, grossMinutes - breakMins)

  await timeLogRepo.upsert({
    id: crypto.randomUUID(),
    work_date: manualDate.value,
    clock_in_at: inDate.toISOString(),
    clock_out_at: outDate.toISOString(),
    break_minutes: breakMins,
    duration_minutes: netMinutes,
    shift_type: netMinutes > 480 ? 'overtime' : 'regular',
    summary_note: manualSummary.value.trim(),
    client_updated_at: new Date().toISOString(),
    deleted_at: null,
  })

  manualSummary.value = ''
  showManualForm.value = false
  toast.success('Manual shift saved locally.')
  await loadLogs()
  void syncStore.syncNow()
}

async function handleSaveEdit(): Promise<void> {
  if (!editingLog.value) return

  const log = editingLog.value
  const breakMins = Math.max(0, Number(editBreak.value) || 0)
  let netMinutes = log.duration_minutes

  if (log.clock_out_at) {
    const gross = Math.max(
      0,
      Math.floor((new Date(log.clock_out_at).getTime() - new Date(log.clock_in_at).getTime()) / 60000),
    )
    netMinutes = Math.max(0, gross - breakMins)
  }

  await timeLogRepo.upsert({
    ...log,
    break_minutes: breakMins,
    duration_minutes: netMinutes,
    shift_type: netMinutes > 480 ? 'overtime' : 'regular',
    summary_note: editSummary.value.trim(),
  })

  editDialogOpen.value = false
  editingLog.value = null
  toast.success('Shift updated.')
  await loadLogs()
  void syncStore.syncNow()
}

async function confirmDelete(): Promise<void> {
  if (!deleteTargetId.value) return
  await timeLogRepo.softDelete(deleteTargetId.value)
  deleteTargetId.value = null
  toast.success('Shift removed.')
  await loadLogs()
  void syncStore.syncNow()
}

async function handleExportPdf(): Promise<void> {
  if (!syncStore.isOnline) {
    toast.error('Reconnect online to generate the server PDF DTR.')
    return
  }

  exporting.value = true
  await syncStore.syncNow()
  const ok = await downloadDtrPdf(exportFrom.value, exportTo.value)
  exporting.value = false

  if (ok) {
    toast.success('Official DTR PDF downloaded.')
  } else {
    toast.error('Unable to generate PDF right now.')
  }
}

onMounted(() => {
  void loadLogs()
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="OJT Time & DTR"
      subtitle="Offline-first shift logging with integer-minute precision and PDF export."
    >
      <template #actions>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="cursor-pointer"
          @click="showManualForm = !showManualForm"
        >
          <Plus class="h-3.5 w-3.5" />
          Log Past Shift
        </Button>

        <Button
          v-if="!timerStore.isClockedIn"
          type="button"
          size="sm"
          class="cursor-pointer active:scale-[0.98]"
          @click="handleClockIn"
        >
          <Play class="h-3.5 w-3.5" />
          Clock In
        </Button>
      </template>
    </PageHeader>

    <!-- Active Shift Clock-Out Panel -->
    <section
      v-if="timerStore.isClockedIn"
      class="rounded-xl border border-foreground/30 bg-card p-5 space-y-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <span class="h-2.5 w-2.5 rounded-full bg-status-synced animate-pulse" />
          <span class="font-heading text-sm font-semibold">Active Shift Running</span>
        </div>
        <div class="font-mono text-xl font-semibold tabular-nums">
          {{ timerStore.formattedElapsed }}
        </div>
      </div>

      <form class="grid grid-cols-1 gap-3 sm:grid-cols-12" @submit.prevent="handleClockOut">
        <Input
          v-model="clockOutSummary"
          type="text"
          placeholder="What did you accomplish this shift?"
          class="sm:col-span-7 bg-background"
        />
        <Input
          v-model.number="clockOutBreak"
          type="number"
          min="0"
          max="480"
          aria-label="Break minutes"
          placeholder="Break (min)"
          class="sm:col-span-2 bg-background font-mono tabular-nums"
        />
        <Button type="submit" size="sm" class="sm:col-span-3 h-9 cursor-pointer">
          <Square class="h-3.5 w-3.5" />
          Clock Out
        </Button>
      </form>
    </section>

    <!-- OJT Progress Summary (with exact-position Skeleton) -->
    <section v-if="loading" class="rounded-xl border border-border bg-card p-5 space-y-3">
      <div class="flex items-baseline justify-between gap-2">
        <div class="space-y-1.5">
          <Skeleton class="h-3.5 w-36" />
          <Skeleton class="h-6 w-44" />
        </div>
        <div class="flex flex-col items-end space-y-1.5">
          <Skeleton class="h-4 w-12" />
          <Skeleton class="h-3.5 w-28" />
        </div>
      </div>
      <Skeleton class="h-2 w-full rounded-full" />
    </section>

    <section v-else class="rounded-xl border border-border bg-card p-5 space-y-3">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <div class="space-y-0.5">
          <p class="text-xs font-medium text-muted-foreground">Cumulative OJT Progress</p>
          <p class="font-mono text-lg font-semibold tabular-nums">
            {{ formatDurationMinutes(completedMinutes) }}
            <span class="text-sm font-normal text-muted-foreground">
              / {{ formatDurationMinutes(requiredMinutes) }}
            </span>
          </p>
        </div>
        <div class="text-right">
          <span class="font-mono text-sm font-semibold tabular-nums">{{ completionPercent }}%</span>
          <p class="text-xs text-muted-foreground font-mono tabular-nums">
            {{ formatDurationMinutes(remainingMinutes) }} remaining
          </p>
        </div>
      </div>

      <div class="h-2 w-full overflow-hidden rounded-full bg-accent">
        <div
          class="h-full rounded-full bg-foreground transition-all duration-300"
          :style="{ width: `${completionPercent}%` }"
        />
      </div>
    </section>

    <!-- Manual Past Shift Form -->
    <form
      v-if="showManualForm"
      class="rounded-xl border border-border bg-card p-5 space-y-4"
      @submit.prevent="handleAddManualShift"
    >
      <h2 class="font-heading text-sm font-semibold">Log Past Shift</h2>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="space-y-1.5">
          <Label for="m-date" class="text-xs text-muted-foreground">Date</Label>
          <Input id="m-date" v-model="manualDate" type="date" required class="bg-background font-mono text-xs" />
        </div>
        <div class="space-y-1.5">
          <Label for="m-in" class="text-xs text-muted-foreground">Time In</Label>
          <Input id="m-in" v-model="manualIn" type="time" required class="bg-background font-mono text-xs" />
        </div>
        <div class="space-y-1.5">
          <Label for="m-out" class="text-xs text-muted-foreground">Time Out</Label>
          <Input id="m-out" v-model="manualOut" type="time" required class="bg-background font-mono text-xs" />
        </div>
        <div class="space-y-1.5">
          <Label for="m-break" class="text-xs text-muted-foreground">Break (min)</Label>
          <Input
            id="m-break"
            v-model.number="manualBreak"
            type="number"
            min="0"
            max="480"
            class="bg-background font-mono text-xs tabular-nums"
          />
        </div>
      </div>

      <div class="flex flex-col gap-3 sm:flex-row">
        <Input
          v-model="manualSummary"
          type="text"
          placeholder="Accomplishment note for DTR..."
          class="flex-1 bg-background"
        />
        <Button type="submit" size="sm" class="h-9 cursor-pointer">Save Shift</Button>
      </div>
    </form>

    <!-- PDF Export Bar & TanStack Vue DataTable -->
    <section class="rounded-xl border border-border bg-card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 class="font-heading text-sm font-semibold">Shift History</h2>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <input
            v-model="exportFrom"
            type="date"
            aria-label="Export from date"
            class="rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
          />
          <span class="text-muted-foreground">to</span>
          <input
            v-model="exportTo"
            type="date"
            aria-label="Export to date"
            class="rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="exporting"
            class="cursor-pointer"
            @click="handleExportPdf"
          >
            <Download class="h-3.5 w-3.5" />
            {{ exporting ? 'Generating...' : 'Export PDF' }}
          </Button>
        </div>
      </div>

      <div v-if="loading" class="p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <Skeleton class="h-8 w-56" />
          <Skeleton class="h-4 w-16" />
        </div>
        <div class="space-y-2 border-t border-border pt-3">
          <div
            v-for="idx in 4"
            :key="idx"
            class="grid grid-cols-12 items-center gap-3 py-1.5"
          >
            <Skeleton class="col-span-2 h-4" />
            <Skeleton class="col-span-2 h-4" />
            <Skeleton class="col-span-1 h-4" />
            <Skeleton class="col-span-2 h-4" />
            <Skeleton class="col-span-4 h-4" />
            <Skeleton class="col-span-1 h-4" />
          </div>
        </div>
      </div>

      <div v-else-if="logs.length === 0" class="p-4">
        <EmptyState
          title="No shifts logged yet"
          description="Tap Clock In to start a live shift timer or Log Past Shift to record earlier OJT hours."
        >
          <template #icon><Clock class="h-4 w-4" /></template>
        </EmptyState>
      </div>

      <DataTable
        v-else
        :columns="columns"
        :data="logs"
        search-placeholder="Search accomplishments or dates..."
        :page-size="10"
      />
    </section>

    <!-- Edit Shift Dialog -->
    <Dialog v-model:open="editDialogOpen">
      <DialogContent class="sm:max-w-md border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle class="font-heading text-base font-semibold">Edit Shift</DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            Update the break deduction or accomplishment summary for {{ editingLog?.work_date }}.
          </DialogDescription>
        </DialogHeader>

        <form class="space-y-4" @submit.prevent="handleSaveEdit">
          <div class="space-y-1.5">
            <Label for="edit-break" class="text-xs text-muted-foreground">Break (minutes)</Label>
            <Input
              id="edit-break"
              v-model.number="editBreak"
              type="number"
              min="0"
              max="480"
              class="bg-background font-mono tabular-nums"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="edit-summary" class="text-xs text-muted-foreground">Accomplishment Note</Label>
            <Input
              id="edit-summary"
              v-model="editSummary"
              type="text"
              placeholder="Summary shown on official DTR..."
              class="bg-background"
            />
          </div>

          <DialogFooter class="gap-2 sm:gap-2">
            <Button type="button" variant="outline" size="sm" @click="editDialogOpen = false">
              Cancel
            </Button>
            <Button type="submit" size="sm" class="cursor-pointer">Save Changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Delete Confirmation Dialog -->
    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete shift record?"
      description="This shift will be removed locally and soft-deleted across your synced devices."
      confirm-label="Delete Shift"
      @confirm="confirmDelete"
    />
  </BlurFade>
</template>
