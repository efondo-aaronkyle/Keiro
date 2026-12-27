<script setup lang="ts">
import type { ColumnDef } from '@tanstack/vue-table'
import { Clock, Coffee, Download, Pencil, Play, Plus, Square, Trash2 } from 'lucide-vue-next'
import { AnimatePresence, motion } from 'motion-v'
import { computed, h, onMounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import CountUp from '@/components/motion/CountUp.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import DataTable from '@/components/shared/DataTable.vue'
import DatePicker from '@/components/shared/DatePicker.vue'
import DateRangePicker, { type DateRangePreset } from '@/components/shared/DateRangePicker.vue'
import EmptyState from '@/components/shared/EmptyState.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import TimePicker from '@/components/shared/TimePicker.vue'
import { Badge } from '@/components/ui/badge'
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
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/components/ui/number-field'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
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
const periodFilter = ref<'all' | 'week' | 'month' | 'custom'>('all')

// Log Past Shift dialog state
const manualDialogOpen = ref<boolean>(false)

// Delete confirmation dialog state
const deleteDialogOpen = ref<boolean>(false)
const deleteTarget = ref<LocalTimeLog | null>(null)
const deletingRowId = ref<string | null>(null)

const deleteDescription = computed<string>(() => {
  if (!deleteTarget.value) {
    return "This shift will be permanently removed. This can't be undone."
  }
  const { main } = formatDisplayDate(deleteTarget.value.work_date)
  const duration = deleteTarget.value.clock_out_at
    ? formatDurationMinutes(deleteTarget.value.duration_minutes)
    : 'active shift'
  return `Remove ${main} (${duration}) from your Daily Time Record. This can't be undone.`
})

// Edit shift dialog state
const editDialogOpen = ref<boolean>(false)
const editingLog = ref<LocalTimeLog | null>(null)
const editDate = ref<string>('')
const editIn = ref<string>('09:00')
const editOut = ref<string>('18:00')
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
const estimatedDaysLeft = computed<number>(() => Math.ceil(remainingMinutes.value / 480))

function shiftIsoOffsetDays(baseDateStr: string, daysDelta: number): string {
  const date = new Date(`${baseDateStr}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + daysDelta)
  return date.toISOString().slice(0, 10)
}

const filteredLogs = computed<LocalTimeLog[]>(() => {
  if (periodFilter.value === 'all') return logs.value
  return logs.value.filter(
    (item) => item.work_date >= exportFrom.value && item.work_date <= exportTo.value,
  )
})

function selectPeriodTab(next: 'all' | 'week' | 'month'): void {
  periodFilter.value = next
  if (next === 'week') {
    exportFrom.value = shiftIsoOffsetDays(todayStr, -6)
    exportTo.value = todayStr
  } else if (next === 'month') {
    exportFrom.value = `${todayStr.slice(0, 8)}01`
    exportTo.value = todayStr
  } else {
    const oldest = logs.value.reduce(
      (min, item) => (item.work_date < min ? item.work_date : min),
      `${todayStr.slice(0, 8)}01`,
    )
    exportFrom.value = oldest
    exportTo.value = todayStr
  }
}

function handleRangeFromUpdate(nextFrom: string): void {
  exportFrom.value = nextFrom
  periodFilter.value = 'custom'
}

function handleRangeToUpdate(nextTo: string): void {
  exportTo.value = nextTo
  periodFilter.value = 'custom'
}

interface ShiftPreviewMath {
  grossMinutes: number
  breakMinutes: number
  netMinutes: number
}

function computeShiftPreview(
  dateStr: string,
  inStr: string,
  outStr: string,
  breakMins: number,
): ShiftPreviewMath | null {
  const inDate = new Date(`${dateStr}T${inStr}:00`)
  const outDate = new Date(`${dateStr}T${outStr}:00`)
  if (Number.isNaN(inDate.getTime()) || Number.isNaN(outDate.getTime()) || outDate <= inDate) {
    return null
  }
  const grossMinutes = Math.floor((outDate.getTime() - inDate.getTime()) / 60000)
  const safeBreak = Math.max(0, Number(breakMins) || 0)
  return {
    grossMinutes,
    breakMinutes: safeBreak,
    netMinutes: Math.max(0, grossMinutes - safeBreak),
  }
}

const manualPreview = computed<ShiftPreviewMath | null>(() =>
  computeShiftPreview(manualDate.value, manualIn.value, manualOut.value, manualBreak.value),
)

const editPreview = computed<ShiftPreviewMath | null>(() => {
  if (!editingLog.value?.clock_out_at) return null
  return computeShiftPreview(editDate.value, editIn.value, editOut.value, editBreak.value)
})

const activeManualPreset = computed<'full' | 'half' | null>(() => {
  if (manualIn.value === '09:00' && manualOut.value === '18:00' && manualBreak.value === 60) {
    return 'full'
  }
  if (manualIn.value === '09:00' && manualOut.value === '13:00' && manualBreak.value === 0) {
    return 'half'
  }
  return null
})

function formatDisplayDate(isoDate: string): { main: string; weekday: string } {
  const d = new Date(`${isoDate}T12:00:00`)
  if (Number.isNaN(d.getTime())) {
    return { main: isoDate, weekday: '' }
  }
  return {
    main: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
  }
}

function formatLocalTime(iso: string | null): string {
  if (!iso) return 'Now'
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

function formatClockInBannerTime(iso: string | undefined): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function toTimeInputValue(iso: string | null): string {
  if (!iso) return '18:00'
  const d = new Date(iso)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

function applyManualPreset(preset: 'full' | 'half' | 'nobreak'): void {
  if (preset === 'full') {
    manualIn.value = '09:00'
    manualOut.value = '18:00'
    manualBreak.value = 60
  } else if (preset === 'half') {
    manualIn.value = '09:00'
    manualOut.value = '13:00'
    manualBreak.value = 0
  } else {
    manualBreak.value = 0
  }
}

const exportPresets = computed<DateRangePreset[]>(() => {
  const oldest = logs.value.reduce(
    (min, item) => (item.work_date < min ? item.work_date : min),
    todayStr,
  )
  return [
    { label: 'This Month', from: `${todayStr.slice(0, 8)}01`, to: todayStr },
    { label: 'Last 15 Days', from: shiftIsoOffsetDays(todayStr, -14), to: todayStr },
    { label: 'Last 7 Days', from: shiftIsoOffsetDays(todayStr, -6), to: todayStr },
    { label: 'All Shifts', from: oldest, to: todayStr },
  ]
})

function openManualDialog(): void {
  manualDate.value = todayStr
  manualIn.value = '09:00'
  manualOut.value = '18:00'
  manualBreak.value = authStore.user?.internship_profile?.default_break_minutes ?? 60
  manualSummary.value = ''
  manualDialogOpen.value = true
}

function openEditDialog(log: LocalTimeLog): void {
  editingLog.value = log
  editDate.value = log.work_date
  editIn.value = toTimeInputValue(log.clock_in_at)
  editOut.value = toTimeInputValue(log.clock_out_at)
  editBreak.value = log.break_minutes
  editSummary.value = log.summary_note
  editDialogOpen.value = true
}

const columns: ColumnDef<LocalTimeLog, unknown>[] = [
  {
    accessorKey: 'work_date',
    header: 'Date',
    cell: ({ row }) => {
      const { main, weekday } = formatDisplayDate(row.original.work_date)
      return h('div', { class: 'flex items-baseline justify-center gap-1.5 whitespace-nowrap' }, [
        h('span', { class: 'font-medium text-foreground tabular-nums' }, main),
        weekday ? h('span', { class: 'font-mono text-[11px] text-muted-foreground' }, weekday) : null,
      ])
    },
  },
  {
    id: 'window',
    header: 'Time In / Out',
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
        row.original.break_minutes > 0 ? `${row.original.break_minutes}m` : 'None',
      ),
  },
  {
    accessorKey: 'duration_minutes',
    header: 'Hours Worked',
    cell: ({ row }) => {
      if (!row.original.clock_out_at) {
        return h(
          Badge,
          { variant: 'outline', class: 'gap-1.5 font-mono text-[11px] text-foreground' },
          () => [
            h('span', { class: 'size-1.5 rounded-full bg-status-synced animate-pulse' }),
            'Active',
          ],
        )
      }
      const mins = row.original.duration_minutes
      return h('div', { class: 'flex items-center justify-center gap-1.5 whitespace-nowrap' }, [
        h(
          'span',
          {
            class:
              mins > 0
                ? 'font-mono font-semibold text-foreground tabular-nums'
                : 'font-mono text-muted-foreground tabular-nums',
          },
          formatDurationMinutes(mins),
        ),
        mins > 480
          ? h(
              Badge,
              { variant: 'secondary', class: 'px-1.5 py-0 font-mono text-[10px]' },
              () => 'OT',
            )
          : null,
      ])
    },
  },
  {
    accessorKey: 'summary_note',
    header: 'What You Did',
    enableSorting: false,
    cell: ({ row }) =>
      h(
        'span',
        {
          class: row.original.summary_note
            ? 'block min-w-[180px] text-foreground'
            : 'block min-w-[180px] text-muted-foreground/60',
        },
        row.original.summary_note || 'No note added',
      ),
  },
  {
    id: 'actions',
    header: 'Actions',
    enableSorting: false,
    cell: ({ row }) =>
      h('div', { class: 'flex justify-center gap-1' }, [
        h(Tooltip, {}, () => [
          h(TooltipTrigger, { asChild: true }, () =>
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
          ),
          h(TooltipContent, { class: 'text-xs' }, () => 'Edit shift'),
        ]),
        h(Tooltip, {}, () => [
          h(TooltipTrigger, { asChild: true }, () =>
            h(
              Button,
              {
                type: 'button',
                variant: 'ghost',
                size: 'icon-sm',
                'aria-label': 'Delete shift',
                class: 'text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer',
                onClick: () => {
                  deleteTarget.value = row.original
                  deleteDialogOpen.value = true
                },
              },
              () => h(Trash2, { class: 'h-3.5 w-3.5' }),
            ),
          ),
          h(TooltipContent, { class: 'text-xs' }, () => 'Delete shift'),
        ]),
      ]),
  },
]

async function loadLogs(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  logs.value = await timeLogRepo.listActive()
  await timerStore.hydrateActiveShift()
  clockOutBreak.value = timerStore.usedLiveBreaks
    ? timerStore.recordedBreakMinutes
    : (timerStore.activeShift?.break_minutes ??
      authStore.user?.internship_profile?.default_break_minutes ??
      60)
  loading.value = false
}

watch(
  () => [timerStore.usedLiveBreaks, timerStore.recordedBreakMinutes] as const,
  ([usedLive, mins]) => {
    if (usedLive) {
      clockOutBreak.value = mins
    }
  },
)

function handleTakeBreak(): void {
  if (timerStore.startBreak()) {
    toast.success('Break started. Work timer paused.')
  }
}

function handleResumeWork(): void {
  if (timerStore.resumeWork()) {
    clockOutBreak.value = timerStore.recordedBreakMinutes
    toast.success('Back to work. Break time saved to this shift.')
  }
}

async function handleClockIn(): Promise<void> {
  await timerStore.clockIn(
    timezone.value,
    authStore.user?.internship_profile?.default_break_minutes ?? 60,
  )
  toast.success('Clocked in. Timer is running.')
  await loadLogs()
}

async function handleClockOut(): Promise<void> {
  await timerStore.clockOut(clockOutSummary.value, clockOutBreak.value)
  clockOutSummary.value = ''
  toast.success('Shift saved to your Daily Time Record.')
  await loadLogs()
}

async function handleAddManualShift(): Promise<void> {
  const inDate = new Date(`${manualDate.value}T${manualIn.value}:00`)
  const outDate = new Date(`${manualDate.value}T${manualOut.value}:00`)

  if (Number.isNaN(inDate.getTime()) || Number.isNaN(outDate.getTime()) || outDate <= inDate) {
    toast.error('Time out must be after time in.')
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
  manualDialogOpen.value = false
  toast.success('Past shift saved.')
  await loadLogs()
  void syncStore.syncNow()
}

async function handleSaveEdit(): Promise<void> {
  if (!editingLog.value) return

  const log = editingLog.value
  const breakMins = Math.max(0, Number(editBreak.value) || 0)
  let nextClockIn = log.clock_in_at
  let nextClockOut = log.clock_out_at
  let netMinutes = log.duration_minutes

  if (log.clock_out_at) {
    const inDate = new Date(`${editDate.value}T${editIn.value}:00`)
    const outDate = new Date(`${editDate.value}T${editOut.value}:00`)
    if (Number.isNaN(inDate.getTime()) || Number.isNaN(outDate.getTime()) || outDate <= inDate) {
      toast.error('Time out must be after time in.')
      return
    }
    nextClockIn = inDate.toISOString()
    nextClockOut = outDate.toISOString()
    const gross = Math.max(0, Math.floor((outDate.getTime() - inDate.getTime()) / 60000))
    netMinutes = Math.max(0, gross - breakMins)
  }

  await timeLogRepo.upsert({
    ...log,
    work_date: editDate.value,
    clock_in_at: nextClockIn,
    clock_out_at: nextClockOut,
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
  const target = deleteTarget.value
  if (!target) return
  deleteDialogOpen.value = false
  // Wait for Dialog fade-out, then smoothly animate the table row out before removing
  await new Promise((resolve) => setTimeout(resolve, 120))
  deletingRowId.value = target.id
  await new Promise((resolve) => setTimeout(resolve, 210))
  await timeLogRepo.softDelete(target.id)
  deletingRowId.value = null
  toast.success('Shift deleted.')
  await loadLogs()
  void syncStore.syncNow()
}

async function handleExportPdf(): Promise<void> {
  if (!syncStore.isOnline) {
    toast.error('Connect to the internet to download your timesheet PDF.')
    return
  }

  exporting.value = true
  await syncStore.syncNow()
  const ok = await downloadDtrPdf(exportFrom.value, exportTo.value)
  exporting.value = false

  if (ok) {
    toast.success('Daily Time Record PDF downloaded.')
  } else {
    toast.error('Unable to generate PDF right now.')
  }
}

onMounted(() => {
  void loadLogs(true)
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Daily Time Record"
      subtitle="Track your daily work hours, breaks, and download your printable timesheet PDF."
    >
      <template #actions>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="cursor-pointer"
          @click="openManualDialog"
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

    <!-- Active Shift Clock-Out Panel with smooth motion-v AnimatePresence -->
    <AnimatePresence>
      <motion.section
        v-if="timerStore.isClockedIn"
        :initial="{ opacity: 0, y: -8, scale: 0.99 }"
        :animate="{ opacity: 1, y: 0, scale: 1 }"
        :exit="{ opacity: 0, y: -8, scale: 0.99 }"
        :transition="{ duration: 0.2, ease: 'easeOut' }"
        class="rounded-xl border bg-card p-5 space-y-4 transition-colors duration-200"
        :class="timerStore.isOnBreak ? 'border-status-pending/45' : 'border-foreground/30'"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="space-y-0.5">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="h-2.5 w-2.5 rounded-full animate-pulse"
                :class="timerStore.isOnBreak ? 'bg-status-pending' : 'bg-status-synced'"
              />
              <span class="font-heading text-sm font-semibold">
                {{ timerStore.isOnBreak ? 'On Break' : 'Shift in Progress' }}
              </span>
              <Badge
                v-if="!timerStore.isOnBreak && timerStore.totalBreakSeconds > 0"
                variant="secondary"
                class="font-mono text-[10px] tabular-nums"
              >
                Total break · {{ timerStore.formattedTotalBreak }}
              </Badge>
            </div>
            <p class="text-xs text-muted-foreground">
              <template v-if="timerStore.isOnBreak">
                Work time paused at
                <span class="font-mono font-medium text-foreground tabular-nums">
                  {{ timerStore.formattedElapsed }}
                </span>
              </template>
              <template v-else>
                Clocked in at {{ formatClockInBannerTime(timerStore.activeShift?.clock_in_at) }}
              </template>
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <Transition name="keiro-page" mode="out-in">
              <Button
                v-if="!timerStore.isOnBreak"
                key="dtr-break"
                type="button"
                variant="outline"
                size="sm"
                class="min-w-[136px] cursor-pointer active:scale-[0.98]"
                @click="handleTakeBreak"
              >
                <Coffee class="h-3.5 w-3.5" />
                Take Break
              </Button>
              <Button
                v-else
                key="dtr-resume"
                type="button"
                variant="default"
                size="sm"
                class="min-w-[136px] cursor-pointer active:scale-[0.98]"
                @click="handleResumeWork"
              >
                <Play class="h-3.5 w-3.5" />
                Resume Work
              </Button>
            </Transition>

            <div class="min-w-[116px] text-left sm:text-right">
              <Transition name="keiro-page" mode="out-in">
                <div v-if="timerStore.isOnBreak" key="dtr-break-clock">
                  <p class="text-[10px] uppercase tracking-wider text-status-pending">
                    Break Time
                  </p>
                  <p class="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {{ timerStore.formattedTotalBreak }}
                  </p>
                </div>
                <div v-else key="dtr-work-clock">
                  <p class="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Work Time
                  </p>
                  <p class="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {{ timerStore.formattedElapsed }}
                  </p>
                </div>
              </Transition>
            </div>
          </div>
        </div>

        <form class="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end" @submit.prevent="handleClockOut">
          <div class="sm:col-span-6 space-y-1.5">
            <Label for="co-summary" class="text-xs text-muted-foreground">What did you work on?</Label>
            <Input
              id="co-summary"
              v-model="clockOutSummary"
              type="text"
              placeholder="Brief note of tasks finished today..."
              class="bg-background"
            />
          </div>
          <div class="sm:col-span-3 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="co-break" class="text-xs text-muted-foreground">Break (min)</Label>
              <span class="font-mono text-[10px] text-muted-foreground">
                {{ timerStore.usedLiveBreaks ? 'Auto-tracked' : 'Default' }}
              </span>
            </div>
            <NumberField
              id="co-break"
              v-model="clockOutBreak"
              :min="0"
              :max="480"
              :step="15"
            >
              <NumberFieldContent>
                <NumberFieldDecrement class="cursor-pointer" />
                <NumberFieldInput aria-label="Break minutes" class="bg-background font-mono text-xs tabular-nums" />
                <NumberFieldIncrement class="cursor-pointer" />
              </NumberFieldContent>
            </NumberField>
          </div>
          <Button
            type="submit"
            size="sm"
            :variant="timerStore.isOnBreak ? 'outline' : 'default'"
            class="sm:col-span-3 h-9 cursor-pointer active:scale-[0.98]"
          >
            <Square class="h-3.5 w-3.5" />
            Clock Out &amp; Save
          </Button>
        </form>
      </motion.section>
    </AnimatePresence>

    <!-- OJT Progress Hero Card (Exact-Position Skeleton) -->
    <section v-if="loading" class="rounded-xl border border-border bg-card p-5 space-y-4">
      <div class="flex items-baseline justify-between gap-2">
        <div class="space-y-2">
          <Skeleton class="h-3.5 w-32" />
          <Skeleton class="h-7 w-48" />
        </div>
        <Skeleton class="h-5 w-20 rounded-md" />
      </div>
      <Skeleton class="h-2 w-full rounded-full" />
      <div class="grid grid-cols-2 gap-3 border-t border-border/70 pt-3.5 sm:grid-cols-4">
        <div v-for="idx in 4" :key="idx" class="space-y-1.5">
          <Skeleton class="h-3 w-16" />
          <Skeleton class="h-4 w-20" />
        </div>
      </div>
    </section>

    <SpotlightCard v-else class="bg-gradient-to-t from-card via-card to-card/60">
      <div class="p-5 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="space-y-1">
            <p class="text-xs font-medium text-muted-foreground">Internship Hours</p>
            <p class="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              <CountUp :to="completedMinutes" :formatter="formatDurationMinutes" />
              <span class="ml-1.5 text-sm font-normal text-muted-foreground">
                / {{ formatDurationMinutes(requiredMinutes) }}
              </span>
            </p>
          </div>

          <Badge
            variant="outline"
            class="rounded-md border-border bg-background/70 px-2 py-0.5 font-mono text-xs font-medium text-foreground tabular-nums"
          >
            {{ completionPercent }}% complete
          </Badge>
        </div>

        <div class="h-2 w-full overflow-hidden rounded-full bg-accent">
          <motion.div
            :initial="{ scaleX: 0 }"
            :animate="{ scaleX: Math.min(1, Math.max(0, completionPercent / 100)) }"
            :transition="{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }"
            class="h-full w-full origin-left rounded-full bg-foreground"
          />
        </div>

        <div class="grid grid-cols-2 gap-3 border-t border-border/70 pt-3.5 sm:grid-cols-4">
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Completed</p>
            <p class="font-mono text-xs font-semibold text-foreground tabular-nums">
              {{ formatDurationMinutes(completedMinutes) }}
            </p>
          </div>
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Remaining</p>
            <p class="font-mono text-xs font-semibold text-foreground tabular-nums">
              {{ formatDurationMinutes(remainingMinutes) }}
            </p>
          </div>
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Est. Days Left</p>
            <p class="font-mono text-xs font-semibold text-foreground tabular-nums">
              ~{{ estimatedDaysLeft }} {{ estimatedDaysLeft === 1 ? 'workday' : 'workdays' }}
            </p>
          </div>
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Shifts Logged</p>
            <p class="font-mono text-xs font-semibold text-foreground tabular-nums">
              {{ logs.length }} {{ logs.length === 1 ? 'shift' : 'shifts' }}
            </p>
          </div>
        </div>
      </div>
    </SpotlightCard>

    <!-- Shift History & PDF Export -->
    <section class="rounded-xl border border-border bg-card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <div class="space-y-0.5">
          <h2 class="font-heading text-sm font-semibold">Shift History</h2>
          <p class="text-xs text-muted-foreground">
            Filter shifts by date — Export PDF downloads the exact range shown below.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <DateRangePicker
            :from="exportFrom"
            :to="exportTo"
            :presets="exportPresets"
            @update:from="handleRangeFromUpdate"
            @update:to="handleRangeToUpdate"
          />

          <Tooltip>
            <TooltipTrigger as-child>
              <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="exporting"
                class="h-8 cursor-pointer"
                @click="handleExportPdf"
              >
                <Download class="h-3.5 w-3.5" />
                {{ exporting ? 'Generating...' : 'Export PDF' }}
              </Button>
            </TooltipTrigger>
            <TooltipContent class="text-xs">
              Download printable timesheet PDF for selected dates
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      <Transition name="keiro-page" mode="out-in">
        <div v-if="loading" key="loading" class="p-4 space-y-3">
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

        <div v-else-if="logs.length === 0" key="empty" class="p-4">
          <EmptyState
            title="No shifts logged yet"
            description="Tap Clock In to start a live timer or Log Past Shift to add earlier hours."
          >
            <template #icon><Clock class="h-4 w-4" /></template>
          </EmptyState>
        </div>

        <DataTable
          v-else
          key="table"
          :columns="columns"
          :data="filteredLogs"
          :get-row-id="(row) => row.id"
          :exiting-row-id="deletingRowId"
          item-label="shift"
          search-placeholder="Search dates or notes..."
          :page-size="10"
        >
          <template #filters>
            <div class="inline-flex items-center rounded-md border border-border bg-background p-0.5">
              <button
                v-for="opt in [
                  { value: 'all', label: 'All' },
                  { value: 'week', label: 'This Week' },
                  { value: 'month', label: 'This Month' },
                ] as const"
                :key="opt.value"
                type="button"
                class="rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
                :class="
                  periodFilter === opt.value
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                "
                @click="selectPeriodTab(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </template>
        </DataTable>
      </Transition>
    </section>

    <!-- Log Past Shift Dialog (with presets & transparent hours breakdown) -->
    <Dialog v-model:open="manualDialogOpen">
      <DialogContent class="sm:max-w-lg border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle class="font-heading text-base font-semibold">Log Past Shift</DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            Log a shift you worked earlier. Total hours update automatically below.
          </DialogDescription>
        </DialogHeader>

        <!-- Quick Presets -->
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] text-muted-foreground mr-1">Presets:</span>
          <button
            type="button"
            class="rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer"
            :class="
              activeManualPreset === 'full'
                ? 'border-foreground/30 bg-accent text-foreground'
                : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
            "
            @click="applyManualPreset('full')"
          >
            Full Day (9am–6pm)
          </button>
          <button
            type="button"
            class="rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer"
            :class="
              activeManualPreset === 'half'
                ? 'border-foreground/30 bg-accent text-foreground'
                : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
            "
            @click="applyManualPreset('half')"
          >
            Half Day (9am–1pm)
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="handleAddManualShift">
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label for="m-date" class="text-xs text-muted-foreground">Date</Label>
              <DatePicker id="m-date" v-model="manualDate" aria-label="Shift date" />
            </div>
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <Label for="m-break" class="text-xs text-muted-foreground">Break (minutes)</Label>
                <button
                  v-if="manualBreak > 0"
                  type="button"
                  class="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                  @click="applyManualPreset('nobreak')"
                >
                  No break
                </button>
              </div>
              <NumberField
                id="m-break"
                v-model="manualBreak"
                :min="0"
                :max="480"
                :step="15"
              >
                <NumberFieldContent>
                  <NumberFieldDecrement class="cursor-pointer" />
                  <NumberFieldInput class="bg-background font-mono text-xs tabular-nums" />
                  <NumberFieldIncrement class="cursor-pointer" />
                </NumberFieldContent>
              </NumberField>
            </div>
            <div class="space-y-1.5">
              <Label for="m-in" class="text-xs text-muted-foreground">Time In</Label>
              <TimePicker id="m-in" v-model="manualIn" aria-label="Time in" />
            </div>
            <div class="space-y-1.5">
              <Label for="m-out" class="text-xs text-muted-foreground">Time Out</Label>
              <TimePicker id="m-out" v-model="manualOut" aria-label="Time out" />
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="m-note" class="text-xs text-muted-foreground">What You Did</Label>
              <span class="text-[11px] text-muted-foreground/70">Optional</span>
            </div>
            <Input
              id="m-note"
              v-model="manualSummary"
              type="text"
              placeholder="Brief note of what you worked on..."
              class="bg-background"
            />
          </div>

          <!-- Transparent Live Calculated Hours Preview -->
          <div class="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs">
            <div class="flex items-center gap-2 min-w-0">
              <Clock class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <div class="min-w-0">
                <p class="font-medium text-foreground">Total Hours</p>
                <p v-if="manualPreview" class="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {{ formatDurationMinutes(manualPreview.grossMinutes) }} shift
                  <template v-if="manualPreview.breakMinutes > 0">
                    − {{ manualPreview.breakMinutes }}m break
                  </template>
                </p>
              </div>
            </div>
            <span
              v-if="manualPreview"
              class="shrink-0 font-mono text-sm font-semibold text-foreground tabular-nums"
            >
              {{ formatDurationMinutes(manualPreview.netMinutes) }}
            </span>
            <span v-else class="shrink-0 font-mono text-xs text-destructive">
              Time out must be after time in
            </span>
          </div>

          <DialogFooter class="gap-2 sm:gap-2">
            <Button type="button" variant="outline" size="sm" @click="manualDialogOpen = false">
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              :disabled="manualPreview === null"
              class="cursor-pointer"
            >
              Save Shift
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Full-Field Edit Shift Dialog -->
    <Dialog v-model:open="editDialogOpen">
      <DialogContent class="sm:max-w-lg border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle class="font-heading text-base font-semibold">Edit Shift</DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            Update the date, times, break, or note for this shift.
          </DialogDescription>
        </DialogHeader>

        <form class="space-y-4" @submit.prevent="handleSaveEdit">
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label for="edit-date" class="text-xs text-muted-foreground">Date</Label>
              <DatePicker id="edit-date" v-model="editDate" aria-label="Edit shift date" />
            </div>
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <Label for="edit-break" class="text-xs text-muted-foreground">Break (minutes)</Label>
                <button
                  v-if="editBreak > 0"
                  type="button"
                  class="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                  @click="editBreak = 0"
                >
                  No break
                </button>
              </div>
              <NumberField
                id="edit-break"
                v-model="editBreak"
                :min="0"
                :max="480"
                :step="15"
              >
                <NumberFieldContent>
                  <NumberFieldDecrement class="cursor-pointer" />
                  <NumberFieldInput class="bg-background font-mono text-xs tabular-nums" />
                  <NumberFieldIncrement class="cursor-pointer" />
                </NumberFieldContent>
              </NumberField>
            </div>

            <template v-if="editingLog?.clock_out_at">
              <div class="space-y-1.5">
                <Label for="edit-in" class="text-xs text-muted-foreground">Time In</Label>
                <TimePicker id="edit-in" v-model="editIn" aria-label="Edit time in" />
              </div>
              <div class="space-y-1.5">
                <Label for="edit-out" class="text-xs text-muted-foreground">Time Out</Label>
                <TimePicker id="edit-out" v-model="editOut" aria-label="Edit time out" />
              </div>
            </template>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="edit-summary" class="text-xs text-muted-foreground">What You Did</Label>
              <span class="text-[11px] text-muted-foreground/70">Optional</span>
            </div>
            <Input
              id="edit-summary"
              v-model="editSummary"
              type="text"
              placeholder="Summary shown on your printable timesheet..."
              class="bg-background"
            />
          </div>

          <div
            v-if="editingLog?.clock_out_at"
            class="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs"
          >
            <div class="flex items-center gap-2 min-w-0">
              <Clock class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <div class="min-w-0">
                <p class="font-medium text-foreground">Total Hours</p>
                <p v-if="editPreview" class="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {{ formatDurationMinutes(editPreview.grossMinutes) }} shift
                  <template v-if="editPreview.breakMinutes > 0">
                    − {{ editPreview.breakMinutes }}m break
                  </template>
                </p>
              </div>
            </div>
            <span
              v-if="editPreview"
              class="shrink-0 font-mono text-sm font-semibold text-foreground tabular-nums"
            >
              {{ formatDurationMinutes(editPreview.netMinutes) }}
            </span>
            <span v-else class="shrink-0 font-mono text-xs text-destructive">
              Time out must be after time in
            </span>
          </div>

          <DialogFooter class="gap-2 sm:gap-2">
            <Button type="button" variant="outline" size="sm" @click="editDialogOpen = false">
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              :disabled="Boolean(editingLog?.clock_out_at) && editPreview === null"
              class="cursor-pointer"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Delete Confirmation Dialog -->
    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete this shift?"
      :description="deleteDescription"
      confirm-label="Delete"
      @confirm="confirmDelete"
    />
  </BlurFade>
</template>
