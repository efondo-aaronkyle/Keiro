import type { LocalStandupEntry, LocalTimeLog } from '@/db/keiro-db'

export interface DailyVelocityPoint {
  date: string
  label: string
  minutes: number
  hours: number
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return date.toISOString().slice(0, 10)
}

function getWeekdayLabel(isoDate: string): string {
  const dayIndex = new Date(`${isoDate}T00:00:00Z`).getUTCDay()
  return WEEKDAY_LABELS[dayIndex] ?? ''
}

export function calculateStandupStreak(
  entries: LocalStandupEntry[],
  todayDate: string,
): number {
  const loggedDates = new Set<string>(
    entries
      .filter((entry) => entry.deleted_at === null)
      .map((entry) => entry.entry_date),
  )

  const yesterdayDate = shiftIsoDate(todayDate, -1)
  let cursor = loggedDates.has(todayDate)
    ? todayDate
    : loggedDates.has(yesterdayDate)
      ? yesterdayDate
      : null

  if (!cursor) {
    return 0
  }

  let streak = 0
  while (loggedDates.has(cursor)) {
    streak += 1
    cursor = shiftIsoDate(cursor, -1)
  }

  return streak
}

export function buildWeeklyVelocity(
  logs: LocalTimeLog[],
  todayDate: string,
): DailyVelocityPoint[] {
  const minutesByDate = new Map<string, number>()

  for (const log of logs) {
    if (log.deleted_at !== null) {
      continue
    }
    const previous = minutesByDate.get(log.work_date) ?? 0
    minutesByDate.set(log.work_date, previous + Math.max(0, log.duration_minutes))
  }

  const points: DailyVelocityPoint[] = []
  for (let offset = -6; offset <= 0; offset += 1) {
    const date = shiftIsoDate(todayDate, offset)
    const minutes = minutesByDate.get(date) ?? 0
    const hours = Math.round((minutes / 60) * 10) / 10

    points.push({
      date,
      label: getWeekdayLabel(date),
      minutes,
      hours,
    })
  }

  return points
}