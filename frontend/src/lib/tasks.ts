import type { LocalTask } from '@/db/keiro-db'

const PRIORITY_RANK: Record<LocalTask['priority'], number> = {
  high: 0,
  medium: 1,
  low: 2,
}

export interface StandupAutofillResult {
  yesterday: string
  today: string
  completedCount: number
  activeCount: number
}

/**
 * Sorts tasks inside a Kanban column: High -> Medium -> Low priority,
 * then soonest due date, then most recently updated.
 */
export function sortTasksForColumn(tasks: LocalTask[]): LocalTask[] {
  return [...tasks].sort((a, b) => {
    const prioDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    if (prioDiff !== 0) return prioDiff

    if (a.due_date && b.due_date && a.due_date !== b.due_date) {
      return a.due_date.localeCompare(b.due_date)
    }
    if (a.due_date && !b.due_date) return -1
    if (!a.due_date && b.due_date) return 1

    return b.client_updated_at.localeCompare(a.client_updated_at)
  })
}

export interface TaskBoardSummary {
  total: number
  todo: number
  inProgress: number
  done: number
  completionPercent: number
  overdueCount: number
  dueSoonCount: number
}

/**
 * Checks whether a non-completed task's due date is strictly before `todayIso` (YYYY-MM-DD).
 */
export function isTaskOverdue(task: LocalTask, todayIso: string): boolean {
  if (task.status === 'done' || !task.due_date) return false
  return task.due_date < todayIso
}

/**
 * Checks whether a non-completed task is due today or within the next `windowDays` days.
 */
export function isTaskDueSoon(task: LocalTask, todayIso: string, windowDays = 3): boolean {
  if (task.status === 'done' || !task.due_date) return false
  if (task.due_date < todayIso) return false

  const start = new Date(`${todayIso}T00:00:00Z`)
  const due = new Date(`${task.due_date}T00:00:00Z`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(due.getTime())) return false

  const diffDays = Math.round((due.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
  return diffDays >= 0 && diffDays <= windowDays
}

/**
 * Computes top-level KPI metrics for the Intern Task Board summary card.
 */
export function computeTaskBoardSummary(tasks: LocalTask[], todayIso: string): TaskBoardSummary {
  const total = tasks.length
  let todo = 0
  let inProgress = 0
  let done = 0
  let overdueCount = 0
  let dueSoonCount = 0

  for (const task of tasks) {
    if (task.status === 'todo') todo += 1
    else if (task.status === 'in_progress') inProgress += 1
    else if (task.status === 'done') done += 1

    if (isTaskOverdue(task, todayIso)) overdueCount += 1
    else if (isTaskDueSoon(task, todayIso)) dueSoonCount += 1
  }

  return {
    total,
    todo,
    inProgress,
    done,
    completionPercent: total > 0 ? Math.round((done / total) * 100) : 0,
    overdueCount,
    dueSoonCount,
  }
}

/**
 * Builds plain, paste-ready Yesterday & Today standup lines from the intern's local tasks.
 * - Yesterday: tasks marked Done (most recently completed first, up to 6 items)
 * - Today: tasks currently In Progress (falling back to top To Do items if none are In Progress)
 */
export function buildStandupAutofillFromTasks(tasks: LocalTask[]): StandupAutofillResult {
  const completed = tasks
    .filter((t) => t.status === 'done')
    .sort((a, b) =>
      (b.completed_at ?? b.client_updated_at).localeCompare(a.completed_at ?? a.client_updated_at),
    )
    .slice(0, 6)

  const inProgress = sortTasksForColumn(tasks.filter((t) => t.status === 'in_progress'))
  const activePool =
    inProgress.length > 0
      ? inProgress.slice(0, 6)
      : sortTasksForColumn(tasks.filter((t) => t.status === 'todo')).slice(0, 4)

  return {
    yesterday: completed.map((t) => `- ${t.title}`).join('\n'),
    today: activePool.map((t) => `- ${t.title}`).join('\n'),
    completedCount: completed.length,
    activeCount: activePool.length,
  }
}
