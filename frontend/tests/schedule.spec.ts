import { describe, expect, it } from 'vitest'
import type { ExcludedDayEntry, LocalStandupEntry, LocalTimeLog } from '@/db/keiro-db'
import { calculateStandupStreak } from '@/lib/analytics'
import { buildActivityHeatmap } from '@/lib/heatmap'
import { calculateProjectedFinishDate, normalizeExcludedDays } from '@/lib/schedule'

function makeLog(workDate: string, durationMinutes = 480): LocalTimeLog {
  return {
    id: `log-${workDate}`,
    work_date: workDate,
    clock_in_at: `${workDate}T01:00:00Z`,
    clock_out_at: `${workDate}T09:00:00Z`,
    break_minutes: 60,
    duration_minutes: durationMinutes,
    shift_type: 'regular',
    summary_note: 'Work',
    client_updated_at: `${workDate}T09:00:00Z`,
    deleted_at: null,
  }
}

function makeStandup(entryDate: string): LocalStandupEntry {
  return {
    id: `std-${entryDate}`,
    entry_date: entryDate,
    yesterday: 'Done',
    today: 'Next',
    blockers: '',
    client_updated_at: `${entryDate}T08:00:00Z`,
    deleted_at: null,
  }
}

describe('holidays & excused days schedule + streak protection', () => {
  it('projects finish date skipping weekends and marked holidays/school days', () => {
    const excluded: ExcludedDayEntry[] = [
      { date: '2026-12-25', type: 'holiday', label: 'Christmas Day' },
      { date: '2026-12-29', type: 'school', label: 'Thesis Defense' },
    ]

    // 3 workdays remaining (24h = 1440m) starting Thu Dec 24, 2026:
    // Thu Dec 24 (1), Fri Dec 25 (holiday), Sat/Sun Dec 26-27 (weekend),
    // Mon Dec 28 (2), Tue Dec 29 (school), Wed Dec 30 (3 -> finish)
    const result = calculateProjectedFinishDate({
      remainingMinutes: 1440,
      todayDate: '2026-12-24',
      excludedDates: excluded,
      dailyTargetMinutes: 480,
    })

    expect(result.estimatedWorkdays).toBe(3)
    expect(result.projectedDate).toBe('2026-12-30')
    expect(result.skippedExcludedCount).toBe(2)
  })

  it('protects both standup streak and heatmap attendance streak across marked excused days', () => {
    const excluded: ExcludedDayEntry[] = [
      { date: '2026-12-24', type: 'school', label: 'Capstone Defense' },
    ]

    const standups = [makeStandup('2026-12-25'), makeStandup('2026-12-23')]
    expect(calculateStandupStreak(standups, '2026-12-25', [])).toBe(1)
    expect(calculateStandupStreak(standups, '2026-12-25', excluded)).toBe(2)

    const heatmap = buildActivityHeatmap({
      logs: [makeLog('2026-12-25', 480), makeLog('2026-12-23', 480)],
      standups: [],
      tasks: [],
      excludedDates: excluded,
      todayDate: '2026-12-25',
      timezone: 'Asia/Manila',
      weekCount: 8,
    })

    expect(heatmap.dayByDate['2026-12-24']?.excludedDay?.label).toBe('Capstone Defense')
    expect(heatmap.summary.currentStreak).toBe(2)
    expect(heatmap.summary.longestStreak).toBe(2)
  })

  it('deduplicates and sorts excluded dates cleanly', () => {
    const normalized = normalizeExcludedDays([
      { date: '2026-12-30', type: 'holiday', label: 'Rizal Day' },
      { date: '2026-12-25', type: 'holiday', label: 'Christmas' },
      { date: '2026-12-25', type: 'leave', label: 'Updated Label' },
    ])

    expect(normalized).toEqual([
      { date: '2026-12-25', type: 'leave', label: 'Updated Label' },
      { date: '2026-12-30', type: 'holiday', label: 'Rizal Day' },
    ])
  })
})
