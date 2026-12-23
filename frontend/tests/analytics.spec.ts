import { describe, expect, it } from 'vitest'
import type { LocalStandupEntry, LocalTimeLog } from '../src/db/keiro-db'
import { buildWeeklyVelocity, calculateStandupStreak } from '../src/lib/analytics'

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

function makeLog(workDate: string, durationMinutes: number): LocalTimeLog {
  return {
    id: `log-${workDate}-${durationMinutes}`,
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

describe('analytics helpers', () => {
  it('calculates consecutive standup streak ending today', () => {
    const entries = [
      makeStandup('2026-12-23'),
      makeStandup('2026-12-22'),
      makeStandup('2026-12-21'),
      makeStandup('2026-12-19'), // gap on Dec 20
    ]

    expect(calculateStandupStreak(entries, '2026-12-23')).toBe(3)
  })

  it('keeps active streak alive if yesterday was logged but today is not yet', () => {
    const entries = [makeStandup('2026-12-22'), makeStandup('2026-12-21')]

    expect(calculateStandupStreak(entries, '2026-12-23')).toBe(2)
  })

  it('returns zero streak when neither today nor yesterday was logged', () => {
    const entries = [makeStandup('2026-12-20')]

    expect(calculateStandupStreak(entries, '2026-12-23')).toBe(0)
  })

  it('builds a 7-day velocity series summing multiple shifts on the same day', () => {
    const logs = [
      makeLog('2026-12-23', 240),
      makeLog('2026-12-23', 180), // 420m = 7.0h
      makeLog('2026-12-21', 480), // 480m = 8.0h
      makeLog('2026-12-10', 480), // outside 7-day window
    ]

    const series = buildWeeklyVelocity(logs, '2026-12-23')

    expect(series).toHaveLength(7)
    expect(series[0]?.date).toBe('2026-12-17')
    expect(series[6]?.date).toBe('2026-12-23')
    expect(series[6]?.minutes).toBe(420)
    expect(series[6]?.hours).toBe(7)
    expect(series[4]?.date).toBe('2026-12-21')
    expect(series[4]?.minutes).toBe(480)
    expect(series[4]?.hours).toBe(8)
  })
})
