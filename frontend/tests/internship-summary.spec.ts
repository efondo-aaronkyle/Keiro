import { describe, expect, it } from 'vitest'
import type {
  LocalDevNote,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'
import {
  compileInternshipSummary,
  formatResumeBulletsForClipboard,
} from '@/lib/internship-summary'

function makeLog(workDate: string, durationMinutes: number, summaryNote: string): LocalTimeLog {
  return {
    id: `log-${workDate}-${durationMinutes}`,
    work_date: workDate,
    clock_in_at: `${workDate}T01:00:00Z`,
    clock_out_at: `${workDate}T09:00:00Z`,
    break_minutes: 60,
    duration_minutes: durationMinutes,
    shift_type: 'regular',
    summary_note: summaryNote,
    client_updated_at: `${workDate}T09:00:00Z`,
    deleted_at: null,
  }
}

function makeTask(title: string, status: LocalTask['status']): LocalTask {
  return {
    id: `task-${title}`,
    title,
    description: 'Uses Laravel and PostgreSQL',
    status,
    priority: 'high',
    due_date: null,
    completed_at: status === 'done' ? '2026-12-25T10:00:00Z' : null,
    client_updated_at: '2026-12-25T10:00:00Z',
    deleted_at: null,
  }
}

function makeNote(title: string, category: LocalDevNote['category'], content: string): LocalDevNote {
  return {
    id: `note-${title}`,
    title,
    category,
    content_markdown: content,
    is_pinned: false,
    client_updated_at: '2026-12-25T11:00:00Z',
    deleted_at: null,
  }
}

function makeStandup(entryDate: string, today: string): LocalStandupEntry {
  return {
    id: `std-${entryDate}`,
    entry_date: entryDate,
    yesterday: 'Reviewed PRs',
    today,
    blockers: '',
    client_updated_at: `${entryDate}T08:00:00Z`,
    deleted_at: null,
  }
}

describe('internship summary & resume compiler', () => {
  it('aggregates hours, completed tasks, notes, skills, and deduplicated resume bullets', () => {
    const compiled = compileInternshipSummary({
      logs: [
        makeLog('2026-12-20', 480, 'Built Vue 3 offline PWA sync queue'),
        makeLog('2026-12-26', 240, 'Shipped Playwright E2E tests'),
      ],
      standups: [makeStandup('2026-12-26', '- Shipped Playwright E2E tests\n- Documented API contract')],
      tasks: [
        makeTask('Implemented Laravel Sanctum auth flow', 'done'),
        makeTask('Pending backlog item', 'todo'),
      ],
      notes: [
        makeNote('Docker PostgreSQL Isolation Fix', 'bug', 'Fixed TypeScript & Docker test config'),
      ],
      profile: {
        companyName: 'Acme Tech',
        supervisorName: 'Jane Lead',
        roleTitle: 'Full-Stack Developer Intern',
        requiredMinutes: 30000,
        startDate: '2026-12-01',
      },
      todayDate: '2026-12-26',
    })

    expect(compiled.totalMinutes).toBe(720)
    expect(compiled.daysWorked).toBe(2)
    expect(compiled.completedTasksCount).toBe(1)
    expect(compiled.startDate).toBe('2026-12-01')
    expect(compiled.endDate).toBe('2026-12-26')

    // Done tasks come first, followed by deduplicated shift notes and standups
    expect(compiled.resumeBullets).toEqual([
      'Implemented Laravel Sanctum auth flow',
      'Shipped Playwright E2E tests',
      'Built Vue 3 offline PWA sync queue',
      'Documented API contract',
    ])

    // Auto-extracted skills from notes, tasks, and shifts
    expect(compiled.skills).toContain('Laravel')
    expect(compiled.skills).toContain('Vue 3')
    expect(compiled.skills).toContain('PostgreSQL')
    expect(compiled.skills).toContain('Docker')
    expect(compiled.skills).toContain('Debugging')
    expect(compiled.overview).toContain('Full-Stack Developer Intern at Acme Tech')
    expect(compiled.notableLearnings).toContain('Docker PostgreSQL Isolation Fix')
  })

  it('formats paste-ready resume bullets with role, company, date range, and skills', () => {
    const text = formatResumeBulletsForClipboard({
      roleTitle: 'Full-Stack Developer Intern',
      companyName: 'Acme Tech',
      startDate: '2026-12-01',
      endDate: '2026-12-26',
      bullets: ['Built offline sync engine', 'Authored Playwright E2E suite'],
      skills: ['Laravel', 'Vue 3', 'TypeScript'],
    })

    expect(text).toContain('Full-Stack Developer Intern — Acme Tech')
    expect(text).toContain('• Built offline sync engine')
    expect(text).toContain('• Authored Playwright E2E suite')
    expect(text).toContain('Skills: Laravel, Vue 3, TypeScript')
  })
})
