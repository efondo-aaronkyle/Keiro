import type { LocalDevNote, LocalStandupEntry, LocalTimeLog } from '@/db/keiro-db'
import { formatDurationMinutes } from '@/lib/duration'

export interface WeekBounds {
  from: string
  to: string
  label: string
}

export interface WeeklyDayRow {
  date: string
  weekday: string
  minutes: number
  hoursFormatted: string
  activity: string
}

export interface CompiledWeeklyDraft {
  from: string
  to: string
  weekLabel: string
  totalMinutes: number
  daysWorked: number
  standupsCount: number
  notesCount: number
  dailyRows: WeeklyDayRow[]
  executiveSummary: string
  keyAccomplishments: string[]
  challenges: string
  nextWeekPlan: string
}

function parseUtcNoon(isoDate: string): Date {
  const parsed = new Date(`${isoDate}T12:00:00Z`)
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed
}

function toIsoDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function formatShortDate(isoDate: string, includeYear: boolean): string {
  const d = parseUtcNoon(isoDate)
  return d.toLocaleDateString(
    'en-US',
    includeYear
      ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
      : { month: 'short', day: 'numeric', timeZone: 'UTC' },
  )
}

/**
 * Computes Monday–Sunday week bounds containing `anchorIsoDate` (YYYY-MM-DD).
 */
export function getWeekBounds(anchorIsoDate: string): WeekBounds {
  const anchor = parseUtcNoon(anchorIsoDate)
  const utcDay = anchor.getUTCDay() // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay

  const monday = new Date(anchor)
  monday.setUTCDate(anchor.getUTCDate() + diffToMonday)

  const sunday = new Date(monday)
  sunday.setUTCDate(monday.getUTCDate() + 6)

  const from = toIsoDateUtc(monday)
  const to = toIsoDateUtc(sunday)
  const sameYear = from.slice(0, 4) === to.slice(0, 4)

  return {
    from,
    to,
    label: `${formatShortDate(from, !sameYear)} – ${formatShortDate(to, true)}`,
  }
}

export function shiftWeek(anchorIsoDate: string, deltaWeeks: number): WeekBounds {
  const d = parseUtcNoon(anchorIsoDate)
  d.setUTCDate(d.getUTCDate() + deltaWeeks * 7)
  return getWeekBounds(toIsoDateUtc(d))
}

/**
 * Compiles shifts, standups, and notes within `[from, to]` into an editable weekly report draft.
 * Runs 100% locally against IndexedDB so interns can draft and copy reports even offline.
 */
export function compileWeeklyDraft(
  logs: LocalTimeLog[],
  standups: LocalStandupEntry[],
  notes: LocalDevNote[],
  from: string,
  to: string,
): CompiledWeeklyDraft {
  const bounds = getWeekBounds(from)
  const weekLogs = logs
    .filter((l) => l.work_date >= from && l.work_date <= to)
    .sort((a, b) => a.work_date.localeCompare(b.work_date))

  const weekStandups = standups
    .filter((s) => s.entry_date >= from && s.entry_date <= to)
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date))

  const weekNotes = notes.filter((n) => {
    const updatedDate = n.client_updated_at.slice(0, 10)
    return updatedDate >= from && updatedDate <= to
  })

  const standupByDate = new Map<string, LocalStandupEntry>()
  for (const s of weekStandups) {
    standupByDate.set(s.entry_date, s)
  }

  const byDate = new Map<string, { minutes: number; notes: string[] }>()
  let totalMinutes = 0

  for (const log of weekLogs) {
    totalMinutes += log.duration_minutes
    const existing = byDate.get(log.work_date) ?? { minutes: 0, notes: [] }
    existing.minutes += log.duration_minutes
    const trimmed = log.summary_note.trim()
    if (trimmed && !existing.notes.includes(trimmed)) {
      existing.notes.push(trimmed)
    }
    byDate.set(log.work_date, existing)
  }

  for (const s of weekStandups) {
    if (!byDate.has(s.entry_date)) {
      byDate.set(s.entry_date, { minutes: 0, notes: [] })
    }
  }

  const sortedDates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b))
  const dailyRows: WeeklyDayRow[] = []
  const keyAccomplishments: string[] = []
  const blockerItems: string[] = []
  let daysWorked = 0

  for (const dateKey of sortedDates) {
    const dayData = byDate.get(dateKey)
    if (!dayData) continue

    if (dayData.minutes > 0) {
      daysWorked += 1
    }

    const parts = [...dayData.notes]
    const standup = standupByDate.get(dateKey)
    if (standup) {
      const todayText = standup.today.trim()
      if (todayText && !parts.includes(todayText)) {
        parts.push(todayText)
      }
      const blockerText = standup.blockers.trim()
      if (blockerText && blockerText.toLowerCase() !== 'none' && !blockerItems.includes(blockerText)) {
        blockerItems.push(blockerText)
      }
    }

    for (const part of parts) {
      if (!keyAccomplishments.includes(part)) {
        keyAccomplishments.push(part)
      }
    }

    const weekday = parseUtcNoon(dateKey).toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: 'UTC',
    })

    dailyRows.push({
      date: dateKey,
      weekday,
      minutes: dayData.minutes,
      hoursFormatted: formatDurationMinutes(dayData.minutes),
      activity: parts.join(' · '),
    })
  }

  const executiveSummary =
    totalMinutes > 0 || keyAccomplishments.length > 0
      ? `Completed ${formatDurationMinutes(totalMinutes)} across ${daysWorked} ${daysWorked === 1 ? 'workday' : 'workdays'} during ${bounds.label}, focusing on ${keyAccomplishments.length > 0 ? keyAccomplishments.slice(0, 2).join('; ') : 'scheduled internship tasks'}.`
      : ''

  return {
    from,
    to,
    weekLabel: bounds.label,
    totalMinutes,
    daysWorked,
    standupsCount: weekStandups.length,
    notesCount: weekNotes.length,
    dailyRows,
    executiveSummary,
    keyAccomplishments,
    challenges: blockerItems.join('\n'),
    nextWeekPlan: '',
  }
}

export function formatWeeklyReportPlainText(params: {
  internName: string
  companyName: string
  weekLabel: string
  totalMinutes: number
  daysWorked: number
  executiveSummary: string
  keyAccomplishments: string[]
  challenges: string
  nextWeekPlan: string
}): string {
  const lines: string[] = [
    `Weekly Accomplishment Report — ${params.weekLabel}`,
    `Intern: ${params.internName}${params.companyName ? ` · ${params.companyName}` : ''}`,
    `Hours Logged: ${formatDurationMinutes(params.totalMinutes)} (${params.daysWorked} ${params.daysWorked === 1 ? 'day' : 'days'})`,
    '',
    'Summary:',
    params.executiveSummary.trim() || '—',
    '',
    'Key Accomplishments:',
    ...(params.keyAccomplishments.length > 0
      ? params.keyAccomplishments.map((item) => `- ${item}`)
      : ['- None listed']),
  ]

  if (params.challenges.trim()) {
    lines.push('', 'Challenges & Learnings:', params.challenges.trim())
  }
  if (params.nextWeekPlan.trim()) {
    lines.push('', 'Plan for Next Week:', params.nextWeekPlan.trim())
  }

  return lines.join('\n')
}
