import type { ExcludedDayEntry, ExcludedDayType } from '@/db/keiro-db'

export interface ExcludedDayTypeMeta {
  type: ExcludedDayType
  label: string
  shortLabel: string
  placeholder: string
}

export const EXCLUDED_DAY_TYPES: ReadonlyArray<ExcludedDayTypeMeta> = [
  {
    type: 'holiday',
    label: 'Holiday',
    shortLabel: 'Holiday',
    placeholder: 'e.g., Independence Day',
  },
  {
    type: 'school',
    label: 'School Day',
    shortLabel: 'School',
    placeholder: 'e.g., Thesis Defense or Finals',
  },
  {
    type: 'leave',
    label: 'Excused Leave',
    shortLabel: 'Leave',
    placeholder: 'e.g., Sick leave or personal errand',
  },
]

export function getExcludedDayTypeLabel(type: ExcludedDayType): string {
  return EXCLUDED_DAY_TYPES.find((item) => item.type === type)?.label ?? 'Day Off'
}

export function normalizeExcludedDays(entries: ExcludedDayEntry[]): ExcludedDayEntry[] {
  const byDate = new Map<string, ExcludedDayEntry>()
  for (const item of entries) {
    const cleanDate = item.date.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) continue
    byDate.set(cleanDate, {
      date: cleanDate,
      type: item.type,
      label: item.label.trim().slice(0, 80),
    })
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
}

export function isWeekendIsoDate(isoDate: string): boolean {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay()
  return day === 0 || day === 6
}

export function isProtectedOffDay(isoDate: string, excludedSet: Set<string>): boolean {
  return isWeekendIsoDate(isoDate) || excludedSet.has(isoDate)
}

export interface ProjectedFinishResult {
  estimatedWorkdays: number
  projectedDate: string | null
  formattedDate: string
  skippedExcludedCount: number
}

/**
 * Calculates the realistic projected internship finish date by advancing Mon–Fri
 * workdays while skipping marked holidays, school days, and excused leaves.
 */
export function calculateProjectedFinishDate(input: {
  remainingMinutes: number
  todayDate: string
  excludedDates?: ExcludedDayEntry[]
  todayAlreadyLoggedMinutes?: number
  dailyTargetMinutes?: number
}): ProjectedFinishResult {
  const dailyTarget = Math.max(60, input.dailyTargetMinutes ?? 480)
  const safeRemaining = Math.max(0, input.remainingMinutes)

  if (safeRemaining === 0) {
    return {
      estimatedWorkdays: 0,
      projectedDate: null,
      formattedDate: 'Goal reached',
      skippedExcludedCount: 0,
    }
  }

  const estimatedWorkdays = Math.ceil(safeRemaining / dailyTarget)
  const excludedSet = new Set<string>((input.excludedDates ?? []).map((item) => item.date))

  // If the intern already logged a full day today, start counting remaining workdays tomorrow
  let cursor =
    (input.todayAlreadyLoggedMinutes ?? 0) >= dailyTarget
      ? shiftIsoDate(input.todayDate, 1)
      : input.todayDate

  let counted = 0
  let skippedExcludedCount = 0
  let guard = 0

  while (counted < estimatedWorkdays && guard < 3650) {
    guard += 1
    if (excludedSet.has(cursor)) {
      if (!isWeekendIsoDate(cursor)) {
        skippedExcludedCount += 1
      }
      cursor = shiftIsoDate(cursor, 1)
      continue
    }

    if (isWeekendIsoDate(cursor)) {
      cursor = shiftIsoDate(cursor, 1)
      continue
    }

    counted += 1
    if (counted >= estimatedWorkdays) {
      break
    }
    cursor = shiftIsoDate(cursor, 1)
  }

  return {
    estimatedWorkdays,
    projectedDate: cursor,
    formattedDate: formatShortScheduleDate(cursor),
    skippedExcludedCount,
  }
}

export function formatShortScheduleDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
