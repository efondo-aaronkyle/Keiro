import { describe, expect, it } from 'vitest'
import type { LocalTask } from '@/db/keiro-db'
import {
  buildStandupAutofillFromTasks,
  computeTaskBoardSummary,
  isTaskDueSoon,
  isTaskOverdue,
  sortTasksForColumn,
} from '@/lib/tasks'

function makeTask(overrides: Partial<LocalTask>): LocalTask {
  return {
    id: crypto.randomUUID(),
    title: 'Sample Task',
    description: '',
    status: 'todo',
    priority: 'medium',
    due_date: null,
    completed_at: null,
    client_updated_at: '2026-12-25T08:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

describe('tasks utilities', () => {
  it('sorts tasks by priority then soonest due date', () => {
    const low = makeTask({ title: 'Low', priority: 'low', due_date: '2026-12-26' })
    const highLate = makeTask({ title: 'High Late', priority: 'high', due_date: '2026-12-30' })
    const highSoon = makeTask({ title: 'High Soon', priority: 'high', due_date: '2026-12-26' })

    const sorted = sortTasksForColumn([low, highLate, highSoon])
    expect(sorted.map((t) => t.title)).toEqual(['High Soon', 'High Late', 'Low'])
  })

  it('flags overdue tasks only when incomplete and due before today', () => {
    const overdue = makeTask({ status: 'in_progress', due_date: '2026-12-24' })
    const dueToday = makeTask({ status: 'todo', due_date: '2026-12-25' })
    const doneOld = makeTask({ status: 'done', due_date: '2026-12-20' })

    expect(isTaskOverdue(overdue, '2026-12-25')).toBe(true)
    expect(isTaskOverdue(dueToday, '2026-12-25')).toBe(false)
    expect(isTaskOverdue(doneOld, '2026-12-25')).toBe(false)
  })

  it('auto-fills standup Yesterday from Done tasks and Today from In Progress tasks', () => {
    const tasks: LocalTask[] = [
      makeTask({
        title: 'Merged auth PR',
        status: 'done',
        completed_at: '2026-12-25T09:00:00Z',
      }),
      makeTask({
        title: 'Build TaskSyncHandler',
        status: 'in_progress',
        priority: 'high',
      }),
      makeTask({
        title: 'Write docs',
        status: 'todo',
        priority: 'low',
      }),
    ]

    const result = buildStandupAutofillFromTasks(tasks)
    expect(result.yesterday).toBe('- Merged auth PR')
    expect(result.today).toBe('- Build TaskSyncHandler')
    expect(result.completedCount).toBe(1)
    expect(result.activeCount).toBe(1)
  })

  it('computes board progress, overdue, and due-soon summary counts', () => {
    const tasks: LocalTask[] = [
      makeTask({ status: 'done', due_date: '2026-12-20' }),
      makeTask({ status: 'in_progress', due_date: '2026-12-24' }), // overdue
      makeTask({ status: 'todo', due_date: '2026-12-27' }), // due soon (within 3 days)
      makeTask({ status: 'todo', due_date: '2027-01-10' }), // later
    ]

    expect(isTaskDueSoon(tasks[2]!, '2026-12-25')).toBe(true)
    expect(isTaskDueSoon(tasks[3]!, '2026-12-25')).toBe(false)

    const summary = computeTaskBoardSummary(tasks, '2026-12-25')
    expect(summary).toEqual({
      total: 4,
      todo: 2,
      inProgress: 1,
      done: 1,
      completionPercent: 25,
      overdueCount: 1,
      dueSoonCount: 1,
    })
  })
})
