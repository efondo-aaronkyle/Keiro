import { TZDate } from '@date-fns/tz'
import { format } from 'date-fns'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { LocalTimeLog } from '@/db/keiro-db'
import { timeLogRepo } from '@/db/repositories'
import {
  type ActiveBreakState,
  beginBreak,
  clearActiveBreakState,
  computeCurrentBreakSeconds,
  computeNetWorkSeconds,
  computeRecordedBreakMinutes,
  computeTotalBreakSeconds,
  createInitialBreakState,
  endBreak,
  loadActiveBreakState,
  saveActiveBreakState,
} from '@/lib/shift-break'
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
  const breakState = ref<ActiveBreakState | null>(null)
  const elapsedSeconds = ref<number>(0)
  const currentBreakSeconds = ref<number>(0)
  const totalBreakSeconds = ref<number>(0)
  let tickerId: number | null = null

  const isClockedIn = computed<boolean>(() => activeShift.value !== null)
  const isOnBreak = computed<boolean>(() => breakState.value?.breakStartedAt !== null && breakState.value !== null)
  const usedLiveBreaks = computed<boolean>(() => breakState.value?.usedLiveBreaks ?? false)
  const breakCount = computed<number>(() => breakState.value?.breakCount ?? 0)
  const recordedBreakMinutes = computed<number>(() =>
    computeRecordedBreakMinutes(totalBreakSeconds.value),
  )

  const formattedElapsed = computed<string>(() => formatElapsedClock(elapsedSeconds.value))
  const formattedCurrentBreak = computed<string>(() =>
    formatElapsedClock(currentBreakSeconds.value),
  )
  const formattedTotalBreak = computed<string>(() => formatElapsedClock(totalBreakSeconds.value))

  function updateElapsed(): void {
    if (!activeShift.value) {
      elapsedSeconds.value = 0
      currentBreakSeconds.value = 0
      totalBreakSeconds.value = 0
      return
    }
    const nowMs = Date.now()
    const currentState = breakState.value ?? createInitialBreakState(activeShift.value.id)
    const curBreak = computeCurrentBreakSeconds(currentState, nowMs)
    const totBreak = computeTotalBreakSeconds(currentState, nowMs)
    currentBreakSeconds.value = curBreak
    totalBreakSeconds.value = totBreak
    elapsedSeconds.value = computeNetWorkSeconds(activeShift.value.clock_in_at, totBreak, nowMs)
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
      breakState.value = loadActiveBreakState(activeShift.value.id)
      startTicker()
    } else {
      stopTicker()
      breakState.value = null
      clearActiveBreakState()
      elapsedSeconds.value = 0
      currentBreakSeconds.value = 0
      totalBreakSeconds.value = 0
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
    const initialBreak = createInitialBreakState(saved.id)
    breakState.value = initialBreak
    saveActiveBreakState(initialBreak)
    startTicker()

    const syncStore = useSyncStore()
    void syncStore.syncNow()

    return saved
  }

  function startBreak(): boolean {
    if (!activeShift.value || isOnBreak.value) {
      return false
    }
    const base = breakState.value ?? createInitialBreakState(activeShift.value.id)
    const next = beginBreak(base, new Date().toISOString())
    breakState.value = next
    saveActiveBreakState(next)
    updateElapsed()
    return true
  }

  function resumeWork(): boolean {
    if (!activeShift.value || !isOnBreak.value || !breakState.value) {
      return false
    }
    const next = endBreak(breakState.value, Date.now())
    breakState.value = next
    saveActiveBreakState(next)
    updateElapsed()
    return true
  }

  async function clockOut(summaryNote = '', breakMinutesOverride?: number): Promise<LocalTimeLog | null> {
    if (!activeShift.value) {
      return null
    }

    const now = new Date()
    let finalBreakState = breakState.value
    if (finalBreakState && finalBreakState.breakStartedAt !== null) {
      finalBreakState = endBreak(finalBreakState, now.getTime())
    }

    const trackedBreakMins = finalBreakState
      ? computeRecordedBreakMinutes(computeTotalBreakSeconds(finalBreakState, now.getTime()))
      : 0

    const resolvedBreakMinutes =
      breakMinutesOverride !== undefined
        ? Math.max(0, breakMinutesOverride)
        : finalBreakState?.usedLiveBreaks
          ? trackedBreakMins
          : activeShift.value.break_minutes

    const startedMs = new Date(activeShift.value.clock_in_at).getTime()
    const grossMinutes = Math.max(0, Math.floor((now.getTime() - startedMs) / 60000))
    const netMinutes = Math.max(0, grossMinutes - resolvedBreakMinutes)

    const closed = await timeLogRepo.upsert({
      ...activeShift.value,
      clock_out_at: now.toISOString(),
      break_minutes: resolvedBreakMinutes,
      duration_minutes: netMinutes,
      shift_type: netMinutes > 480 ? 'overtime' : 'regular',
      summary_note: summaryNote.trim(),
    })

    stopTicker()
    activeShift.value = null
    breakState.value = null
    clearActiveBreakState()
    elapsedSeconds.value = 0
    currentBreakSeconds.value = 0
    totalBreakSeconds.value = 0

    const syncStore = useSyncStore()
    void syncStore.syncNow()

    return closed
  }

  return {
    activeShift,
    elapsedSeconds,
    currentBreakSeconds,
    totalBreakSeconds,
    isClockedIn,
    isOnBreak,
    usedLiveBreaks,
    breakCount,
    recordedBreakMinutes,
    formattedElapsed,
    formattedCurrentBreak,
    formattedTotalBreak,
    hydrateActiveShift,
    clockIn,
    startBreak,
    resumeWork,
    clockOut,
  }
})
