<script setup lang="ts">
import { Download, Play, Plus, Square, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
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

// Export range (defaults to current month)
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

async function handleDelete(id: string): Promise<void> {
  await timeLogRepo.softDelete(id)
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

function formatLocalTime(iso: string | null): string {
  if (!iso) return 'Active'
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

onMounted(() => {
  void loadLogs()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1">
        <h1 class="font-heading text-2xl font-semibold tracking-tight">OJT Time &amp; DTR</h1>
        <p class="text-sm text-muted-foreground">
          Offline-first shift logging with integer-minute precision and PDF export.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent cursor-pointer"
          @click="showManualForm = !showManualForm"
        >
          <Plus class="h-3.5 w-3.5" />
          Log Past Shift
        </button>

        <button
          v-if="!timerStore.isClockedIn"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer"
          @click="handleClockIn"
        >
          <Play class="h-3.5 w-3.5" />
          Clock In
        </button>
      </div>
    </div>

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
        <input
          v-model="clockOutSummary"
          type="text"
          placeholder="What did you accomplish this shift?"
          class="sm:col-span-7 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
        />
        <input
          v-model.number="clockOutBreak"
          type="number"
          min="0"
          max="480"
          aria-label="Break minutes"
          placeholder="Break (min)"
          class="sm:col-span-2 rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground tabular-nums"
        />
        <button
          type="submit"
          class="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer"
        >
          <Square class="h-3.5 w-3.5" />
          Clock Out
        </button>
      </form>
    </section>

    <!-- OJT Progress Summary -->
    <section class="rounded-xl border border-border bg-card p-5 space-y-3">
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
        <div class="space-y-1">
          <label for="m-date" class="block text-xs text-muted-foreground">Date</label>
          <input
            id="m-date"
            v-model="manualDate"
            type="date"
            required
            class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
          />
        </div>
        <div class="space-y-1">
          <label for="m-in" class="block text-xs text-muted-foreground">Time In</label>
          <input
            id="m-in"
            v-model="manualIn"
            type="time"
            required
            class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
          />
        </div>
        <div class="space-y-1">
          <label for="m-out" class="block text-xs text-muted-foreground">Time Out</label>
          <input
            id="m-out"
            v-model="manualOut"
            type="time"
            required
            class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
          />
        </div>
        <div class="space-y-1">
          <label for="m-break" class="block text-xs text-muted-foreground">Break (min)</label>
          <input
            id="m-break"
            v-model.number="manualBreak"
            type="number"
            min="0"
            max="480"
            class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground tabular-nums"
          />
        </div>
      </div>

      <div class="flex flex-col gap-3 sm:flex-row">
        <input
          v-model="manualSummary"
          type="text"
          placeholder="Accomplishment note for DTR..."
          class="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          class="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground cursor-pointer"
        >
          Save Shift
        </button>
      </div>
    </form>

    <!-- PDF Export Bar & Shift Table -->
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
          <button
            type="button"
            :disabled="exporting"
            class="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50 cursor-pointer"
            @click="handleExportPdf"
          >
            <Download class="h-3.5 w-3.5" />
            {{ exporting ? 'Generating...' : 'Export PDF' }}
          </button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-border bg-background/60 text-muted-foreground">
              <th class="px-4 py-2.5 font-medium">Date</th>
              <th class="px-4 py-2.5 font-medium">In / Out</th>
              <th class="px-4 py-2.5 font-medium">Break</th>
              <th class="px-4 py-2.5 font-medium">Net</th>
              <th class="px-4 py-2.5 font-medium">Accomplishment</th>
              <th class="px-4 py-2.5 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody v-auto-animate class="divide-y divide-border">
            <tr v-for="log in logs" :key="log.id" class="hover:bg-accent/40">
              <td class="whitespace-nowrap px-4 py-3 font-mono tabular-nums">{{ log.work_date }}</td>
              <td class="whitespace-nowrap px-4 py-3 font-mono text-muted-foreground tabular-nums">
                {{ formatLocalTime(log.clock_in_at) }} – {{ formatLocalTime(log.clock_out_at) }}
              </td>
              <td class="whitespace-nowrap px-4 py-3 font-mono text-muted-foreground tabular-nums">
                {{ log.break_minutes }}m
              </td>
              <td class="whitespace-nowrap px-4 py-3 font-mono font-semibold tabular-nums">
                {{ log.clock_out_at ? formatDurationMinutes(log.duration_minutes) : 'Running' }}
              </td>
              <td class="min-w-[200px] px-4 py-3 text-foreground">
                {{ log.summary_note || '—' }}
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-right">
                <button
                  type="button"
                  aria-label="Delete shift"
                  class="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                  @click="handleDelete(log.id)"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
            <tr v-if="!loading && logs.length === 0">
              <td colspan="6" class="px-4 py-10 text-center text-muted-foreground">
                No shifts logged yet. Tap <strong>Clock In</strong> or <strong>Log Past Shift</strong> to begin.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
