import { z } from 'zod'
import {
  keiroDb,
  type LocalDevNote,
  type LocalStandupEntry,
  type LocalTask,
  type LocalTimeLog,
} from '@/db/keiro-db'
import {
  devNoteRepo,
  profileRepo,
  standupRepo,
  taskRepo,
  timeLogRepo,
} from '@/db/repositories'

const uuidLikeSchema = z.string().trim().min(8).max(64)

const backupExcludedDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['holiday', 'school', 'leave']),
  label: z.string().max(80),
})

const backupProfileSchema = z.object({
  id: uuidLikeSchema,
  company_name: z.string().max(200),
  supervisor_name: z.string().max(200),
  role_title: z.string().max(200),
  required_minutes: z.number().int().min(60).max(600000),
  default_break_minutes: z.number().int().min(0).max(480),
  timezone: z.string().min(1).max(100),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  excluded_dates: z.array(backupExcludedDaySchema).max(366).optional().default([]),
  client_updated_at: z.string().min(10),
})

const backupTimeLogSchema = z.object({
  id: uuidLikeSchema,
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  clock_in_at: z.string().min(10),
  clock_out_at: z.string().min(10).nullable(),
  break_minutes: z.number().int().min(0).max(480),
  duration_minutes: z.number().int().min(0).max(1440),
  shift_type: z.enum(['regular', 'overtime']),
  summary_note: z.string().max(2000),
  client_updated_at: z.string().min(10),
  deleted_at: z.string().nullable().default(null),
})

const backupTaskSchema = z.object({
  id: uuidLikeSchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000),
  status: z.enum(['todo', 'in_progress', 'done']),
  priority: z.enum(['low', 'medium', 'high']),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  completed_at: z.string().nullable(),
  client_updated_at: z.string().min(10),
  deleted_at: z.string().nullable().default(null),
})

const backupStandupSchema = z.object({
  id: uuidLikeSchema,
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  yesterday: z.string().max(4000),
  today: z.string().max(4000),
  blockers: z.string().max(4000),
  client_updated_at: z.string().min(10),
  deleted_at: z.string().nullable().default(null),
})

const backupNoteSchema = z.object({
  id: uuidLikeSchema,
  title: z.string().trim().min(1).max(255),
  category: z.enum(['bug', 'til', 'snippet', 'architecture']),
  content_markdown: z.string().max(100000),
  is_pinned: z.boolean(),
  client_updated_at: z.string().min(10),
  deleted_at: z.string().nullable().default(null),
})

export const keiroBackupSchema = z.object({
  app: z.literal('keiro'),
  schema_version: z.literal(1),
  exported_at: z.string().min(10),
  account_hint: z
    .object({
      name: z.string().max(200),
      email: z.string().max(255),
    })
    .nullable()
    .optional(),
  data: z.object({
    profile: backupProfileSchema.nullable(),
    time_logs: z.array(backupTimeLogSchema).max(5000),
    tasks: z.array(backupTaskSchema).max(5000),
    standup_entries: z.array(backupStandupSchema).max(5000),
    dev_notes: z.array(backupNoteSchema).max(5000),
  }),
})

export type KeiroBackupV1 = z.infer<typeof keiroBackupSchema>

export interface BackupEntityCounts {
  shifts: number
  tasks: number
  standups: number
  notes: number
  hasProfile: boolean
}

export interface EntityMergeStats {
  incoming: number
  newItems: number
  updatedItems: number
  unchangedItems: number
}

export interface BackupMergePreview {
  exportedAt: string
  accountHint: { name: string; email: string } | null
  shifts: EntityMergeStats
  tasks: EntityMergeStats
  standups: EntityMergeStats
  notes: EntityMergeStats
  hasProfile: boolean
  totalToApply: number
}

export interface BackupRestoreResult {
  shiftsRestored: number
  tasksRestored: number
  standupsRestored: number
  notesRestored: number
  profileUpdated: boolean
  totalRestored: number
  totalSkipped: number
}

export type ParseBackupResult =
  | { ok: true; backup: KeiroBackupV1; counts: BackupEntityCounts }
  | { ok: false; error: string }

interface SyncableLike {
  id: string
  client_updated_at: string
  deleted_at: string | null
}

function classifyEntityMerge<T extends SyncableLike>(
  incoming: T[],
  existing: T[],
): { toApply: T[]; stats: EntityMergeStats } {
  const existingById = new Map<string, T>()
  for (const item of existing) {
    existingById.set(item.id, item)
  }

  const activeIncoming = incoming.filter((item) => item.deleted_at === null)
  const toApply: T[] = []
  let newItems = 0
  let updatedItems = 0
  let unchangedItems = 0

  for (const item of activeIncoming) {
    const current = existingById.get(item.id)
    if (!current) {
      newItems += 1
      toApply.push(item)
      continue
    }

    // Re-activate soft-deleted item or apply strictly newer backup timestamp (LWW)
    if (current.deleted_at !== null || item.client_updated_at > current.client_updated_at) {
      updatedItems += 1
      toApply.push(item)
    } else {
      unchangedItems += 1
    }
  }

  return {
    toApply,
    stats: {
      incoming: activeIncoming.length,
      newItems,
      updatedItems,
      unchangedItems,
    },
  }
}

/**
 * Pure parser and Zod validator for uploaded Keiro backup JSON files.
 */
export function parseAndValidateBackupJson(rawText: string): ParseBackupResult {
  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(rawText)
  } catch {
    return {
      ok: false,
      error: 'This file is not valid JSON. Please choose a .json file exported from Keiro.',
    }
  }

  if (
    typeof parsedJson === 'object' &&
    parsedJson !== null &&
    'app' in parsedJson &&
    (parsedJson as { app?: unknown }).app !== 'keiro'
  ) {
    return {
      ok: false,
      error: 'This file does not look like a Keiro backup.',
    }
  }

  const result = keiroBackupSchema.safeParse(parsedJson)
  if (!result.success) {
    const firstIssue = result.error.issues[0]
    const path = firstIssue?.path.join('.') || 'backup file'
    return {
      ok: false,
      error: `Invalid backup format near "${path}". Please export a fresh Keiro backup and try again.`,
    }
  }

  const backup = result.data
  const counts: BackupEntityCounts = {
    shifts: backup.data.time_logs.filter((i) => i.deleted_at === null).length,
    tasks: backup.data.tasks.filter((i) => i.deleted_at === null).length,
    standups: backup.data.standup_entries.filter((i) => i.deleted_at === null).length,
    notes: backup.data.dev_notes.filter((i) => i.deleted_at === null).length,
    hasProfile: backup.data.profile !== null,
  }

  return { ok: true, backup, counts }
}

/**
 * Pure merge-plan calculator comparing a validated backup against existing local records.
 */
export function computeBackupMergePlan(
  backup: KeiroBackupV1,
  existing: {
    timeLogs: LocalTimeLog[]
    tasks: LocalTask[]
    standups: LocalStandupEntry[]
    notes: LocalDevNote[]
  },
): {
  preview: BackupMergePreview
  shiftsToApply: LocalTimeLog[]
  tasksToApply: LocalTask[]
  standupsToApply: LocalStandupEntry[]
  notesToApply: LocalDevNote[]
} {
  const shifts = classifyEntityMerge(backup.data.time_logs, existing.timeLogs)
  const tasks = classifyEntityMerge(backup.data.tasks, existing.tasks)
  const standups = classifyEntityMerge(backup.data.standup_entries, existing.standups)
  const notes = classifyEntityMerge(backup.data.dev_notes, existing.notes)

  const totalToApply =
    shifts.toApply.length +
    tasks.toApply.length +
    standups.toApply.length +
    notes.toApply.length

  return {
    preview: {
      exportedAt: backup.exported_at,
      accountHint: backup.account_hint ?? null,
      shifts: shifts.stats,
      tasks: tasks.stats,
      standups: standups.stats,
      notes: notes.stats,
      hasProfile: backup.data.profile !== null,
      totalToApply,
    },
    shiftsToApply: shifts.toApply,
    tasksToApply: tasks.toApply,
    standupsToApply: standups.toApply,
    notesToApply: notes.toApply,
  }
}

/**
 * Builds a complete, versioned backup snapshot from local IndexedDB (works 100% offline).
 */
export async function buildLocalBackupSnapshot(
  accountHint: { name: string; email: string } | null,
): Promise<{ backup: KeiroBackupV1; counts: BackupEntityCounts }> {
  const [profile, timeLogs, tasks, standups, notes] = await Promise.all([
    profileRepo.getCurrent(),
    timeLogRepo.listActive(),
    taskRepo.listActive(),
    standupRepo.listActive(),
    devNoteRepo.listActive(),
  ])

  const backup: KeiroBackupV1 = {
    app: 'keiro',
    schema_version: 1,
    exported_at: new Date().toISOString(),
    account_hint: accountHint,
    data: {
      profile: profile ? { ...profile, excluded_dates: profile.excluded_dates ?? [] } : null,
      time_logs: timeLogs,
      tasks,
      standup_entries: standups,
      dev_notes: notes,
    },
  }

  return {
    backup,
    counts: {
      shifts: timeLogs.length,
      tasks: tasks.length,
      standups: standups.length,
      notes: notes.length,
      hasProfile: profile !== null,
    },
  }
}

/**
 * Triggers a client-side `.json` download for a Keiro backup snapshot.
 */
export function downloadBackupFile(backup: KeiroBackupV1, dateLabel: string): string {
  const filename = `keiro-backup-${dateLabel}.json`
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return filename
}

/**
 * Reads local IndexedDB tables to preview how a backup will merge before restoring.
 */
export async function previewLocalBackupMerge(backup: KeiroBackupV1): Promise<BackupMergePreview> {
  const [timeLogs, tasks, standups, notes] = await Promise.all([
    keiroDb.time_logs.toArray(),
    keiroDb.tasks.toArray(),
    keiroDb.standup_entries.toArray(),
    keiroDb.dev_notes.toArray(),
  ])

  return computeBackupMergePlan(backup, { timeLogs, tasks, standups, notes }).preview
}

/**
 * Merges a validated Keiro backup into IndexedDB with zero duplicates and enqueues
 * sync mutations so restored items sync automatically back to PostgreSQL.
 */
export async function applyLocalBackupRestore(
  backup: KeiroBackupV1,
  includeProfile = true,
): Promise<BackupRestoreResult> {
  const [timeLogs, tasks, standups, notes, currentProfile] = await Promise.all([
    keiroDb.time_logs.toArray(),
    keiroDb.tasks.toArray(),
    keiroDb.standup_entries.toArray(),
    keiroDb.dev_notes.toArray(),
    profileRepo.getCurrent(),
  ])

  const plan = computeBackupMergePlan(backup, { timeLogs, tasks, standups, notes })

  for (const shift of plan.shiftsToApply) {
    await timeLogRepo.upsert(shift)
  }
  for (const task of plan.tasksToApply) {
    await taskRepo.upsert(task)
  }
  for (const standup of plan.standupsToApply) {
    await standupRepo.upsert(standup)
  }
  for (const note of plan.notesToApply) {
    await devNoteRepo.upsert(note)
  }

  let profileUpdated = false
  if (includeProfile && backup.data.profile) {
    const targetProfileId = currentProfile?.id ?? backup.data.profile.id
    await profileRepo.save({
      ...backup.data.profile,
      id: targetProfileId,
    })
    profileUpdated = true
  }

  const totalRestored =
    plan.shiftsToApply.length +
    plan.tasksToApply.length +
    plan.standupsToApply.length +
    plan.notesToApply.length

  const totalSkipped =
    plan.preview.shifts.unchangedItems +
    plan.preview.tasks.unchangedItems +
    plan.preview.standups.unchangedItems +
    plan.preview.notes.unchangedItems

  return {
    shiftsRestored: plan.shiftsToApply.length,
    tasksRestored: plan.tasksToApply.length,
    standupsRestored: plan.standupsToApply.length,
    notesRestored: plan.notesToApply.length,
    profileUpdated,
    totalRestored,
    totalSkipped,
  }
}
