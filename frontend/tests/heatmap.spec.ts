import { describe, expect, it } from 'vitest'
import type { LocalStandupEntry, LocalTask, LocalTimeLog } from '@/db/keiro-db'
import { buildActivityHeatmap, calculateHeatmapLevel } from '@/lib/heatmap'

function makeLog(workDate: string, durationMinutes: number, note = 'Work'): LocalTimeLog {
  return {
    id: `log-${workDate}-${durationMinutes}`,
    work_date: workDate,
    clock_in_at: `${workDate}T01:00:00Z`,
    clock_out_at: `${workDate}T09:00:00Z`,
    break_minutes: 60,
    duration_minutes: durationMinutes,
    shift_type: 'regular',
    summary_note: note,
    client_updated_at: `${workDate}T09:00:00Z`,
    deleted_at: null,
  }
}

function makeStandup(entryDate: string): LocalStandupEntry {
  return {
    id: `std-${entryDate}`,
    entry_date: entryDate,
    yesterday: 'Built feature',
    today: 'Ship heatmap',
    blockers: '',
    client_updated_at: `${entryDate}T08:00:00Z`,
    deleted_at: null,
  }
}

function makeDoneTask(title: string, completedAtIso: string): LocalTask {
  return {
    id: `task-${title}`,
    title,
    description: '',
    status: 'done',
    priority: 'medium',
    due_date: null,
    completed_at: completedAtIso,
    client_updated_at: completedAtIso,
    deleted_at: null,
  }
}

describe('activity heatmap aggregator', () => {
  it('classifies monochrome intensity levels against an 8-hour daily goal', () => {
    expect(calculateHeatmapLevel(0, false, 0, 480)).toBe(0)
    expect(calculateHeatmapLevel(0, true, 0, 480)).toBe(1)
    expect(calculateHeatmapLevel(120, false, 0, 480)).toBe(1)
    expect(calculateHeatmapLevel(240, false, 0, 480)).toBe(2)
    expect(calculateHeatmapLevel(360, false, 0, 480)).toBe(3)
    expect(calculateHeatmapLevel(480, false, 0, 480)).toBe(4)
  })

  it('buckets shifts, standups, and timezone-normalized completed tasks onto Sunday-Saturday columns', () => {
    // 2026-12-25 is a Friday (weekday 5)
    const heatmap = buildActivityHeatmap({
      logs: [
        makeLog('2026-12-25', 480, 'Shipped heatmap'),
        makeLog('2026-12-24', 240, 'Half day'),
        makeLog('2026-12-23', 390, 'API refactor'),
      ],
      standups: [makeStandup('2026-12-25'), makeStandup('2026-12-22')],
      tasks: [
        // 2026-12-24T17:30:00Z is 2026-12-25 01:30 AM in Asia/Manila!
        makeDoneTask('Midnight PR merge', '2026-12-24T17:30:00Z'),
      ],
      todayDate: '2026-12-25',
      timezone: 'Asia/Manila',
      weekCount: 12,
    })

    expect(heatmap.weeks).toHaveLength(12)
    expect(heatmap.weeks.every((w) => w.days.length === 7)).toBe(true)

    const friday = heatmap.dayByDate['2026-12-25']
    const saturday = heatmap.dayByDate['2026-12-26']
    const tuesday = heatmap.dayByDate['2026-12-22']

    expect(friday?.isToday).toBe(true)
    expect(friday?.totalMinutes).toBe(480)
    expect(friday?.level).toBe(4)
    expect(friday?.standup?.today).toBe('Ship heatmap')
    expect(friday?.completedTasks.map((t) => t.title)).toEqual(['Midnight PR merge'])

    // Saturday after Friday todayDate should be marked future
    expect(saturday?.isFuture).toBe(true)
    expect(saturday?.level).toBe(0)

    // Standup-only day still lights up at level 1
    expect(tuesday?.totalMinutes).toBe(0)
    expect(tuesday?.level).toBe(1)

    // Summary metrics: Dec 22, 23, 24, 25 = 4 consecutive active days
    expect(heatmap.summary.activeDays).toBe(4)
    expect(heatmap.summary.currentStreak).toBe(4)
    expect(heatmap.summary.longestStreak).toBe(4)
    expect(heatmap.summary.standupDays).toBe(2)
    expect(heatmap.summary.tasksCompleted).toBe(1)
    expect(heatmap.summary.totalMinutes).toBe(1110)
    expect(heatmap.monthLabels.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps current streak alive when yesterday was active even if today has no activity yet', () => {
    const heatmap = buildActivityHeatmap({
      logs: [makeLog('2026-12-24', 480), makeLog('2026-12-23', 480)],
      standups: [],
      tasks: [],
      todayDate: '2026-12-25',
      timezone: 'Asia/Manila',
      weekCount: 8,
    })

    expect(heatmap.summary.currentStreak).toBe(2)
    expect(heatmap.summary.longestStreak).toBe(2)
  })
})
