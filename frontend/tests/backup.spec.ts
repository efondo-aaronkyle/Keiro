import { describe, expect, it } from 'vitest'
import type {
  LocalDevNote,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'
import {
  computeBackupMergePlan,
  parseAndValidateBackupJson,
  type KeiroBackupV1,
} from '@/lib/backup'

function makeSampleBackup(): KeiroBackupV1 {
  return {
    app: 'keiro',
    schema_version: 1,
    exported_at: '2026-12-26T08:00:00Z',
    account_hint: { name: 'Aaron Intern', email: 'aaron@keiro.local' },
    data: {
      profile: {
        id: '11111111-1111-4111-8111-111111111111',
        company_name: 'Chanz Global',
        supervisor_name: 'IT Head',
        role_title: 'Web Developer Intern',
        required_minutes: 30000,
        default_break_minutes: 60,
        timezone: 'Asia/Manila',
        start_date: '2026-12-01',
        client_updated_at: '2026-12-26T08:00:00Z',
      },
      time_logs: [
        {
          id: '22222222-2222-4222-8222-222222222221',
          work_date: '2026-12-25',
          clock_in_at: '2026-12-25T01:00:00Z',
          clock_out_at: '2026-12-25T10:00:00Z',
          break_minutes: 60,
          duration_minutes: 480,
          shift_type: 'regular',
          summary_note: 'New restored shift',
          client_updated_at: '2026-12-25T10:00:00Z',
          deleted_at: null,
        },
        {
          id: '22222222-2222-4222-8222-222222222222',
          work_date: '2026-12-24',
          clock_in_at: '2026-12-24T01:00:00Z',
          clock_out_at: '2026-12-24T10:00:00Z',
          break_minutes: 60,
          duration_minutes: 480,
          shift_type: 'regular',
          summary_note: 'Existing shift unchanged',
          client_updated_at: '2026-12-24T10:00:00Z',
          deleted_at: null,
        },
      ],
      tasks: [
        {
          id: '33333333-3333-4333-8333-333333333331',
          title: 'Updated task from backup',
          description: 'Newer timestamp',
          status: 'done',
          priority: 'high',
          due_date: null,
          completed_at: '2026-12-26T07:00:00Z',
          client_updated_at: '2026-12-26T07:00:00Z',
          deleted_at: null,
        },
      ],
      standup_entries: [
        {
          id: '44444444-4444-4444-8444-444444444441',
          entry_date: '2026-12-25',
          yesterday: 'Finished summary builder',
          today: 'Build backup & restore',
          blockers: '',
          client_updated_at: '2026-12-25T08:00:00Z',
          deleted_at: null,
        },
      ],
      dev_notes: [
        {
          id: '55555555-5555-4555-8555-555555555551',
          title: 'Backup Note',
          category: 'til',
          content_markdown: 'Validated with Zod',
          is_pinned: true,
          client_updated_at: '2026-12-25T09:00:00Z',
          deleted_at: null,
        },
      ],
    },
  }
}

describe('Keiro backup validator & UUID merge planner', () => {
  it('validates a proper Keiro v1 backup JSON and computes exact counts', () => {
    const sample = makeSampleBackup()
    const parsed = parseAndValidateBackupJson(JSON.stringify(sample))

    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    expect(parsed.counts).toEqual({
      shifts: 2,
      tasks: 1,
      standups: 1,
      notes: 1,
      hasProfile: true,
    })
  })

  it('rejects malformed JSON and non-Keiro files with plain-English errors', () => {
    const broken = parseAndValidateBackupJson('{ not valid json')
    expect(broken.ok).toBe(false)
    if (!broken.ok) {
      expect(broken.error).toContain('not valid JSON')
    }

    const foreign = parseAndValidateBackupJson(JSON.stringify({ app: 'other-app', schema_version: 1 }))
    expect(foreign.ok).toBe(false)
    if (!foreign.ok) {
      expect(foreign.error).toContain('Keiro backup')
    }

    const badSchema = parseAndValidateBackupJson(
      JSON.stringify({ app: 'keiro', schema_version: 99, exported_at: '2026-12-26T00:00:00Z', data: {} }),
    )
    expect(badSchema.ok).toBe(false)
  })

  it('computes duplicate-safe UUID merge counts using Last-Write-Wins timestamps', () => {
    const backup = makeSampleBackup()

    const existingLogs: LocalTimeLog[] = [
      {
        ...backup.data.time_logs[1]!,
        client_updated_at: '2026-12-24T12:00:00Z', // strictly newer locally -> skip
      },
    ]
    const existingTasks: LocalTask[] = [
      {
        ...backup.data.tasks[0]!,
        status: 'in_progress',
        client_updated_at: '2026-12-25T07:00:00Z', // older locally -> update
      },
    ]
    const existingStandups: LocalStandupEntry[] = []
    const existingNotes: LocalDevNote[] = []

    const plan = computeBackupMergePlan(backup, {
      timeLogs: existingLogs,
      tasks: existingTasks,
      standups: existingStandups,
      notes: existingNotes,
    })

    expect(plan.preview.shifts).toEqual({
      incoming: 2,
      newItems: 1,
      updatedItems: 0,
      unchangedItems: 1,
    })
    expect(plan.preview.tasks).toEqual({
      incoming: 1,
      newItems: 0,
      updatedItems: 1,
      unchangedItems: 0,
    })
    expect(plan.preview.standups.newItems).toBe(1)
    expect(plan.preview.notes.newItems).toBe(1)
    expect(plan.preview.totalToApply).toBe(4)
  })
})
