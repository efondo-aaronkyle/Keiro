export interface ActiveBreakState {
  shiftId: string
  breakStartedAt: string | null
  accumulatedBreakSeconds: number
  breakCount: number
  usedLiveBreaks: boolean
}

const STORAGE_KEY = 'keiro.activeShiftBreak.v1'

export function createInitialBreakState(shiftId: string): ActiveBreakState {
  return {
    shiftId,
    breakStartedAt: null,
    accumulatedBreakSeconds: 0,
    breakCount: 0,
    usedLiveBreaks: false,
  }
}

export function loadActiveBreakState(shiftId: string): ActiveBreakState {
  if (typeof window === 'undefined') {
    return createInitialBreakState(shiftId)
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialBreakState(shiftId)
    const parsed = JSON.parse(raw) as Partial<ActiveBreakState>
    if (parsed.shiftId !== shiftId) {
      window.localStorage.removeItem(STORAGE_KEY)
      return createInitialBreakState(shiftId)
    }

    return {
      shiftId,
      breakStartedAt: typeof parsed.breakStartedAt === 'string' ? parsed.breakStartedAt : null,
      accumulatedBreakSeconds:
        typeof parsed.accumulatedBreakSeconds === 'number' &&
        Number.isFinite(parsed.accumulatedBreakSeconds)
          ? Math.max(0, Math.floor(parsed.accumulatedBreakSeconds))
          : 0,
      breakCount:
        typeof parsed.breakCount === 'number' && Number.isFinite(parsed.breakCount)
          ? Math.max(0, Math.floor(parsed.breakCount))
          : 0,
      usedLiveBreaks: Boolean(parsed.usedLiveBreaks),
    }
  } catch {
    return createInitialBreakState(shiftId)
  }
}

export function saveActiveBreakState(state: ActiveBreakState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota issues in restricted browser contexts.
  }
}

export function clearActiveBreakState(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}

export function beginBreak(state: ActiveBreakState, nowIso: string): ActiveBreakState {
  if (state.breakStartedAt !== null) {
    return state
  }
  return {
    ...state,
    breakStartedAt: nowIso,
    breakCount: state.breakCount + 1,
    usedLiveBreaks: true,
  }
}

export function endBreak(state: ActiveBreakState, nowMs: number): ActiveBreakState {
  if (state.breakStartedAt === null) {
    return state
  }
  const startedMs = new Date(state.breakStartedAt).getTime()
  const segmentSeconds = Number.isNaN(startedMs)
    ? 0
    : Math.max(0, Math.floor((nowMs - startedMs) / 1000))

  return {
    ...state,
    breakStartedAt: null,
    accumulatedBreakSeconds: state.accumulatedBreakSeconds + segmentSeconds,
    usedLiveBreaks: true,
  }
}

export function computeCurrentBreakSeconds(state: ActiveBreakState, nowMs: number): number {
  if (!state.breakStartedAt) return 0
  const startedMs = new Date(state.breakStartedAt).getTime()
  if (Number.isNaN(startedMs)) return 0
  return Math.max(0, Math.floor((nowMs - startedMs) / 1000))
}

export function computeTotalBreakSeconds(state: ActiveBreakState, nowMs: number): number {
  return state.accumulatedBreakSeconds + computeCurrentBreakSeconds(state, nowMs)
}

export function computeNetWorkSeconds(
  clockInIso: string,
  totalBreakSeconds: number,
  nowMs: number,
): number {
  const startedMs = new Date(clockInIso).getTime()
  if (Number.isNaN(startedMs)) return 0
  const grossSeconds = Math.max(0, Math.floor((nowMs - startedMs) / 1000))
  return Math.max(0, grossSeconds - Math.max(0, totalBreakSeconds))
}

/**
 * Converts live break seconds into integer minutes for `time_logs.break_minutes`.
 * Any non-zero live break rounds cleanly to at least 1 minute so short breaks are never lost.
 */
export function computeRecordedBreakMinutes(totalBreakSeconds: number): number {
  if (totalBreakSeconds <= 0) return 0
  return Math.max(1, Math.round(totalBreakSeconds / 60))
}
