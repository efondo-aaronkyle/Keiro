import type {
  ExcludedDayEntry,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'
import { getWorkDateInTimezone } from '@/stores/timer'

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4

export interface HeatmapDayCell {
  date: string
  weekday: number
  isFuture: boolean
  isToday: boolean
  totalMinutes: number
  shiftCount: number
  shifts: LocalTimeLog[]
  standup: LocalStandupEntry | null
  completedTasks: LocalTask[]
  excludedDay: ExcludedDayEntry | null
  level: HeatmapLevel
}

export interface HeatmapWeekColumn {
  weekIndex: number
  startDate: string
  days: HeatmapDayCell[]
}

export interface HeatmapMonthLabel {
  weekIndex: number
  label: string
}

export interface HeatmapSummary {
  activeDays: number
  totalMinutes: number
  currentStreak: number
  longestStreak: number
  standupDays: number
  tasksCompleted: number
}

export interface ActivityHeatmapData {
  weeks: HeatmapWeekColumn[]
  monthLabels: HeatmapMonthLabel[]
  summary: HeatmapSummary
  dayByDate: Record<string, HeatmapDayCell>
}

export interface BuildHeatmapInput {
  logs: LocalTimeLog[]
  standups: LocalStandupEntry[]
  tasks: LocalTask[]
  excludedDates?: ExcludedDayEntry[]
  todayDate: string
  timezone: string
  weekCount?: number
  dailyGoalMinutes?: number
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return date.toISOString().slice(0, 10)
}

function getUtcWeekday(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay()
}

function getUtcMonth(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCMonth()
}

/**
 * Classifies a day's monochrome intensity level (0–4) from net shift minutes,
 * standup presence, and completed tasks relative to the daily goal (default 8h = 480m).
 */
export function calculateHeatmapLevel(
  totalMinutes: number,
  hasStandup: boolean,
  completedTaskCount: number,
  dailyGoalMinutes = 480,
): HeatmapLevel {
  const goal = Math.max(60, dailyGoalMinutes)

  if (totalMinutes >= goal) return 4
  if (totalMinutes >= Math.round(goal * 0.75)) return 3
  if (totalMinutes >= Math.round(goal * 0.375)) return 2
  if (totalMinutes > 0 || hasStandup || completedTaskCount > 0) return 1
  return 0
}

/**
 * Resolves a completed task's local calendar date (YYYY-MM-DD) in the user's timezone.
 */
function getTaskCompletedDate(task: LocalTask, timezone: string): string | null {
  if (task.deleted_at !== null || task.status !== 'done') return null
  const isoTimestamp = task.completed_at ?? task.client_updated_at
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) return null
  return getWorkDateInTimezone(parsed, timezone)
}

/**
 * Pure date-bucket aggregator that builds a Sunday–Saturday GitHub-style
 * attendance & activity heatmap from local IndexedDB entities with zero extra tables.
 */
export function buildActivityHeatmap(input: BuildHeatmapInput): ActivityHeatmapData {
  const weekCount = Math.max(4, Math.min(52, input.weekCount ?? 12))
  const dailyGoalMinutes = input.dailyGoalMinutes ?? 480

  const shiftsByDate = new Map<string, LocalTimeLog[]>()
  for (const log of input.logs) {
    if (log.deleted_at !== null) continue
    const list = shiftsByDate.get(log.work_date) ?? []
    list.push(log)
    shiftsByDate.set(log.work_date, list)
  }

  const standupByDate = new Map<string, LocalStandupEntry>()
  for (const entry of input.standups) {
    if (entry.deleted_at !== null) continue
    standupByDate.set(entry.entry_date, entry)
  }

  const completedTasksByDate = new Map<string, LocalTask[]>()
  for (const task of input.tasks) {
    const completedDate = getTaskCompletedDate(task, input.timezone)
    if (!completedDate) continue
    const list = completedTasksByDate.get(completedDate) ?? []
    list.push(task)
    completedTasksByDate.set(completedDate, list)
  }

  const excludedByDate = new Map<string, ExcludedDayEntry>()
  for (const excluded of input.excludedDates ?? []) {
    excludedByDate.set(excluded.date, excluded)
  }

  // Align final week column so today sits inside the last column (Sun..Sat)
  const todayWeekday = getUtcWeekday(input.todayDate)
  const currentWeekSunday = shiftIsoDate(input.todayDate, -todayWeekday)
  const gridStartDate = shiftIsoDate(currentWeekSunday, -(weekCount - 1) * 7)

  const weeks: HeatmapWeekColumn[] = []
  const monthLabels: HeatmapMonthLabel[] = []
  const dayByDate: Record<string, HeatmapDayCell> = {}
  const nonFutureDays: HeatmapDayCell[] = []

  let lastLabeledMonth = -1
  let lastLabelWeekIndex = -99

  for (let w = 0; w < weekCount; w += 1) {
    const weekStart = shiftIsoDate(gridStartDate, w * 7)
    const days: HeatmapDayCell[] = []

    for (let d = 0; d < 7; d += 1) {
      const date = shiftIsoDate(weekStart, d)
      const isFuture = date > input.todayDate
      const isToday = date === input.todayDate
      const shifts = isFuture ? [] : (shiftsByDate.get(date) ?? [])
      const totalMinutes = shifts.reduce((sum, item) => sum + Math.max(0, item.duration_minutes), 0)
      const standup = isFuture ? null : (standupByDate.get(date) ?? null)
      const completedTasks = isFuture ? [] : (completedTasksByDate.get(date) ?? [])
      const excludedDay = excludedByDate.get(date) ?? null
      const level: HeatmapLevel = isFuture
        ? 0
        : calculateHeatmapLevel(
            totalMinutes,
            standup !== null,
            completedTasks.length,
            dailyGoalMinutes,
          )

      const cell: HeatmapDayCell = {
        date,
        weekday: d,
        isFuture,
        isToday,
        totalMinutes,
        shiftCount: shifts.length,
        shifts,
        standup,
        completedTasks,
        excludedDay,
        level,
      }

      days.push(cell)
      dayByDate[date] = cell
      if (!isFuture) {
        nonFutureDays.push(cell)
      }
    }

    // Place month label above the week where a month starts (avoid colliding with adjacent labels)
    const representativeDate = days.find((cell) => cell.date.endsWith('-01'))?.date ?? weekStart
    const monthIndex = getUtcMonth(representativeDate)
    if (monthIndex !== lastLabeledMonth && w - lastLabelWeekIndex >= 2) {
      monthLabels.push({
        weekIndex: w,
        label: MONTH_SHORT[monthIndex] ?? '',
      })
      lastLabeledMonth = monthIndex
      lastLabelWeekIndex = w
    }

    weeks.push({
      weekIndex: w,
      startDate: weekStart,
      days,
    })
  }

  // Compute summary KPIs across non-future days in the displayed window
  let activeDays = 0
  let totalMinutes = 0
  let standupDays = 0
  let tasksCompleted = 0
  let longestStreak = 0
  let runningStreak = 0

  for (const day of nonFutureDays) {
    totalMinutes += day.totalMinutes
    if (day.standup) standupDays += 1
    tasksCompleted += day.completedTasks.length

    if (day.level > 0) {
      activeDays += 1
      runningStreak += 1
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak
      }
    } else if (day.excludedDay === null) {
      runningStreak = 0
    }
  }

  // Current attendance streak (bridges across marked Holidays / School Days / Excused Leaves)
  let currentStreak = 0
  const lastIndex = nonFutureDays.length - 1
  if (lastIndex >= 0) {
    let startIdx = lastIndex
    if (nonFutureDays[startIdx]!.level === 0) {
      startIdx -= 1
      while (
        startIdx >= 0 &&
        nonFutureDays[startIdx]!.level === 0 &&
        nonFutureDays[startIdx]!.excludedDay !== null
      ) {
        startIdx -= 1
      }
    }

    if (startIdx >= 0 && nonFutureDays[startIdx]!.level > 0) {
      for (let i = startIdx; i >= 0; i -= 1) {
        const day = nonFutureDays[i]!
        if (day.level > 0) {
          currentStreak += 1
        } else if (day.excludedDay === null) {
          break
        }
      }
    }
  }

  return {
    weeks,
    monthLabels,
    summary: {
      activeDays,
      totalMinutes,
      currentStreak,
      longestStreak,
      standupDays,
      tasksCompleted,
    },
    dayByDate,
  }
}

const HEATMAP_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/**
 * Formats an ISO calendar date (YYYY-MM-DD) into a readable label (e.g., "Fri, Dec 25, 2026").
 */
export function formatHeatmapDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return HEATMAP_DATE_FORMATTER.format(parsed)
}
