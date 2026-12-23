import { TZDate } from '@date-fns/tz'
import { format } from 'date-fns'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { LocalTimeLog } from '@/db/keiro-db'
import { timeLogRepo } from '@/db/repositories'
import { useSyncStore } from '@/stores/sync'

export function formatElapsedClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function getWorkDateInTimezone(date: Date, timezone: string): string {
  try {
    const zoned = new TZDate(date, timezone)
    return format(zoned, 'yyyy-MM-dd')
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export const useTimerStore = defineStore('timer', () => {
  const activeShift = ref<LocalTimeLog | null>(null)
  const elapsedSeconds = ref<number>(0)
  let tickerId: number | null = null

  const isClockedIn = computed<boolean>(() => activeShift.value !== null)
  const formattedElapsed = computed<string>(() => formatElapsedClock(elapsedSeconds.value))

  function updateElapsed(): void {
    if (!activeShift.value) {
      elapsedSeconds.value = 0
      return
    }
    const startedMs = new Date(activeShift.value.clock_in_at).getTime()
    elapsedSeconds.value = Math.max(0, Math.floor((Date.now() - startedMs) / 1000))
  }

  function startTicker(): void {
    stopTicker()
    updateElapsed()
    tickerId = window.setInterval(updateElapsed, 1000)
  }

  function stopTicker(): void {
    if (tickerId !== null) {
      window.clearInterval(tickerId)
      tickerId = null
    }
  }

  async function hydrateActiveShift(): Promise<void> {
    activeShift.value = await timeLogRepo.findOpenShift()
    if (activeShift.value) {
      startTicker()
    } else {
      stopTicker()
      elapsedSeconds.value = 0
    }
  }

  async function clockIn(timezone = 'Asia/Manila', defaultBreakMinutes = 60): Promise<LocalTimeLog> {
    const now = new Date()
    const shift: LocalTimeLog = {
      id: crypto.randomUUID(),
      work_date: getWorkDateInTimezone(now, timezone),
      clock_in_at: now.toISOString(),
      clock_out_at: null,
      break_minutes: Math.max(0, defaultBreakMinutes),
      duration_minutes: 0,
      shift_type: 'regular',
      summary_note: '',
      client_updated_at: now.toISOString(),
      deleted_at: null,
    }

    const saved = await timeLogRepo.upsert(shift)
    activeShift.value = saved
    startTicker()

    const syncStore = useSyncStore()
    void syncStore.syncNow()

    return saved
  }

  async function clockOut(summaryNote = '', breakMinutesOverride?: number): Promise<LocalTimeLog | null> {
    if (!activeShift.value) {
      return null
    }

    const now = new Date()
    const startedMs = new Date(activeShift.value.clock_in_at).getTime()
    const grossMinutes = Math.max(0, Math.floor((now.getTime() - startedMs) / 60000))
    const breakMinutes = Math.max(0, breakMinutesOverride ?? activeShift.value.break_minutes)
    const netMinutes = Math.max(0, grossMinutes - breakMinutes)

    const closed = await timeLogRepo.upsert({
      ...activeShift.value,
      clock_out_at: now.toISOString(),
      break_minutes: breakMinutes,
      duration_minutes: netMinutes,
      shift_type: netMinutes > 480 ? 'overtime' : 'regular',
      summary_note: summaryNote.trim(),
    })

    stopTicker()
    activeShift.value = null
    elapsedSeconds.value = 0

    const syncStore = useSyncStore()
    void syncStore.syncNow()

    return closed
  }

  return {
    activeShift,
    elapsedSeconds,
    isClockedIn,
    formattedElapsed,
    hydrateActiveShift,
    clockIn,
    clockOut,
  }
})
