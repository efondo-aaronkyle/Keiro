import { describe, expect, it } from 'vitest'
import type { LocalDevNote, LocalStandupEntry, LocalTimeLog } from '@/db/keiro-db'
import { compileWeeklyDraft, getWeekBounds, shiftWeek } from '@/lib/weekly-report'

describe('weekly-report utilities', () => {
  it('computes Monday-Sunday bounds for mid-week and Sunday dates', () => {
    const wed = getWeekBounds('2026-12-23')
    expect(wed.from).toBe('2026-12-21')
    expect(wed.to).toBe('2026-12-27')

    const sun = getWeekBounds('2026-12-27')
    expect(sun.from).toBe('2026-12-21')
    expect(sun.to).toBe('2026-12-27')
  })

  it('shifts weeks cleanly backward and forward', () => {
    const prev = shiftWeek('2026-12-21', -1)
    expect(prev.from).toBe('2026-12-14')
    expect(prev.to).toBe('2026-12-20')

    const next = shiftWeek('2026-12-21', 1)
    expect(next.from).toBe('2026-12-28')
    expect(next.to).toBe('2027-01-03')
  })

  it('compiles shifts, standups, and blockers into a deduplicated weekly draft', () => {
    const logs: LocalTimeLog[] = [
      {
        id: 'l-1',
        work_date: '2026-12-22',
        clock_in_at: '2026-12-22T01:00:00Z',
        clock_out_at: '2026-12-22T10:00:00Z',
        break_minutes: 60,
        duration_minutes: 480,
        shift_type: 'regular',
        summary_note: 'Built WeeklyReportPdfExporter',
        client_updated_at: '2026-12-22T10:00:00Z',
        deleted_at: null,
      },
      {
        id: 'l-out',
        work_date: '2026-12-10',
        clock_in_at: '2026-12-10T01:00:00Z',
        clock_out_at: '2026-12-10T10:00:00Z',
        break_minutes: 60,
        duration_minutes: 480,
        shift_type: 'regular',
        summary_note: 'Outside week',
        client_updated_at: '2026-12-10T10:00:00Z',
        deleted_at: null,
      },
    ]

    const standups: LocalStandupEntry[] = [
      {
        id: 's-1',
        entry_date: '2026-12-22',
        yesterday: 'Polished Settings page',
        today: 'Ship weekly PDF generator',
        blockers: 'Waiting for supervisor review',
        client_updated_at: '2026-12-22T02:00:00Z',
        deleted_at: null,
      },
    ]

    const notes: LocalDevNote[] = [
      {
        id: 'n-1',
        title: 'DomPDF A4 tips',
        category: 'til',
        content_markdown: 'Use DejaVu Sans',
        is_pinned: false,
        client_updated_at: '2026-12-23T05:00:00Z',
        deleted_at: null,
      },
    ]

    const draft = compileWeeklyDraft(logs, standups, notes, '2026-12-21', '2026-12-27')
    expect(draft.totalMinutes).toBe(480)
    expect(draft.daysWorked).toBe(1)
    expect(draft.standupsCount).toBe(1)
    expect(draft.notesCount).toBe(1)
    expect(draft.keyAccomplishments).toEqual([
      'Built WeeklyReportPdfExporter',
      'Ship weekly PDF generator',
    ])
    expect(draft.challenges).toBe('Waiting for supervisor review')
    expect(draft.dailyRows).toHaveLength(1)
  })
})
