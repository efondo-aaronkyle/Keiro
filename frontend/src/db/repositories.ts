import {
  keiroDb,
  type ExcludedDayEntry,
  type LocalDevNote,
  type LocalInternshipProfile,
  type LocalStandupEntry,
  type LocalTask,
  type LocalTimeLog,
} from '@/db/keiro-db'
import { enqueueOfflineMutation } from '@/db/sync-client'
import { normalizeExcludedDays } from '@/lib/schedule'

export const timeLogRepo = {
  async listActive(): Promise<LocalTimeLog[]> {
    const all = await keiroDb.time_logs.toArray()
    return all
      .filter((item) => item.deleted_at === null)
      .sort((a, b) => b.clock_in_at.localeCompare(a.clock_in_at))
  },

  async findOpenShift(): Promise<LocalTimeLog | null> {
    const active = await this.listActive()
    return active.find((item) => item.clock_out_at === null) ?? null
  },

  async upsert(log: LocalTimeLog): Promise<LocalTimeLog> {
    const updated: LocalTimeLog = {
      ...log,
      client_updated_at: new Date().toISOString(),
      deleted_at: null,
    }

    await keiroDb.time_logs.put(updated)
    await enqueueOfflineMutation({
      entity_type: 'time_log',
      entity_id: updated.id,
      operation: 'upsert',
      payload: {
        work_date: updated.work_date,
        clock_in_at: updated.clock_in_at,
        clock_out_at: updated.clock_out_at,
        break_minutes: updated.break_minutes,
        duration_minutes: updated.duration_minutes,
        shift_type: updated.shift_type,
        summary_note: updated.summary_note,
      },
      client_updated_at: updated.client_updated_at,
    })

    return updated
  },

  async softDelete(id: string): Promise<void> {
    const existing = await keiroDb.time_logs.get(id)
    if (!existing) return

    const nowIso = new Date().toISOString()
    await keiroDb.time_logs.put({
      ...existing,
      deleted_at: nowIso,
      client_updated_at: nowIso,
    })

    await enqueueOfflineMutation({
      entity_type: 'time_log',
      entity_id: id,
      operation: 'delete',
      payload: {},
      client_updated_at: nowIso,
    })
  },
}

export const standupRepo = {
  async listActive(): Promise<LocalStandupEntry[]> {
    const all = await keiroDb.standup_entries.toArray()
    return all
      .filter((item) => item.deleted_at === null)
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.client_updated_at.localeCompare(a.client_updated_at))
  },

  async upsert(entry: LocalStandupEntry): Promise<LocalStandupEntry> {
    const updated: LocalStandupEntry = {
      ...entry,
      client_updated_at: new Date().toISOString(),
      deleted_at: null,
    }

    await keiroDb.standup_entries.put(updated)
    await enqueueOfflineMutation({
      entity_type: 'standup_entry',
      entity_id: updated.id,
      operation: 'upsert',
      payload: {
        entry_date: updated.entry_date,
        yesterday: updated.yesterday,
        today: updated.today,
        blockers: updated.blockers,
      },
      client_updated_at: updated.client_updated_at,
    })

    return updated
  },

  async softDelete(id: string): Promise<void> {
    const existing = await keiroDb.standup_entries.get(id)
    if (!existing) return

    const nowIso = new Date().toISOString()
    await keiroDb.standup_entries.put({
      ...existing,
      deleted_at: nowIso,
      client_updated_at: nowIso,
    })

    await enqueueOfflineMutation({
      entity_type: 'standup_entry',
      entity_id: id,
      operation: 'delete',
      payload: {},
      client_updated_at: nowIso,
    })
  },
}

export const devNoteRepo = {
  async listActive(): Promise<LocalDevNote[]> {
    const all = await keiroDb.dev_notes.toArray()
    return all
      .filter((item) => item.deleted_at === null)
      .sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) {
          return a.is_pinned ? -1 : 1
        }
        return b.client_updated_at.localeCompare(a.client_updated_at)
      })
  },

  async upsert(note: LocalDevNote): Promise<LocalDevNote> {
    const updated: LocalDevNote = {
      ...note,
      client_updated_at: new Date().toISOString(),
      deleted_at: null,
    }

    await keiroDb.dev_notes.put(updated)
    await enqueueOfflineMutation({
      entity_type: 'dev_note',
      entity_id: updated.id,
      operation: 'upsert',
      payload: {
        title: updated.title,
        category: updated.category,
        content_markdown: updated.content_markdown,
        is_pinned: updated.is_pinned,
      },
      client_updated_at: updated.client_updated_at,
    })

    return updated
  },

  async softDelete(id: string): Promise<void> {
    const existing = await keiroDb.dev_notes.get(id)
    if (!existing) return

    const nowIso = new Date().toISOString()
    await keiroDb.dev_notes.put({
      ...existing,
      deleted_at: nowIso,
      client_updated_at: nowIso,
    })

    await enqueueOfflineMutation({
      entity_type: 'dev_note',
      entity_id: id,
      operation: 'delete',
      payload: {},
      client_updated_at: nowIso,
    })
  },
}

export const profileRepo = {
  async getCurrent(): Promise<LocalInternshipProfile | null> {
    const all = await keiroDb.internship_profiles.toArray()
    return all[0] ?? null
  },

  async save(profile: LocalInternshipProfile): Promise<LocalInternshipProfile> {
    const normalizedExcluded = normalizeExcludedDays(profile.excluded_dates ?? [])
    const updated: LocalInternshipProfile = {
      ...profile,
      excluded_dates: normalizedExcluded,
      client_updated_at: new Date().toISOString(),
    }

    await keiroDb.internship_profiles.put(updated)
    await enqueueOfflineMutation({
      entity_type: 'internship_profile',
      entity_id: updated.id,
      operation: 'upsert',
      payload: {
        company_name: updated.company_name,
        supervisor_name: updated.supervisor_name,
        role_title: updated.role_title,
        required_minutes: updated.required_minutes,
        default_break_minutes: updated.default_break_minutes,
        timezone: updated.timezone,
        start_date: updated.start_date,
        excluded_dates: normalizedExcluded,
      },
      client_updated_at: updated.client_updated_at,
    })

    return updated
  },

  async saveExcludedDates(
    excludedDates: ExcludedDayEntry[],
    fallbackProfile?: Partial<LocalInternshipProfile> | null,
  ): Promise<LocalInternshipProfile> {
    const existing = await this.getCurrent()
    const base: LocalInternshipProfile = existing ?? {
      id: fallbackProfile?.id ?? crypto.randomUUID(),
      company_name: fallbackProfile?.company_name ?? '',
      supervisor_name: fallbackProfile?.supervisor_name ?? '',
      role_title: fallbackProfile?.role_title ?? 'Software Developer Intern',
      required_minutes: fallbackProfile?.required_minutes ?? 30000,
      default_break_minutes: fallbackProfile?.default_break_minutes ?? 60,
      timezone: fallbackProfile?.timezone ?? 'Asia/Manila',
      start_date: fallbackProfile?.start_date ?? null,
      excluded_dates: [],
      client_updated_at: new Date().toISOString(),
    }

    return this.save({
      ...base,
      excluded_dates: excludedDates,
    })
  },
}

export const taskRepo = {
  async listActive(): Promise<LocalTask[]> {
    const all = await keiroDb.tasks.toArray()
    return all
      .filter((item) => item.deleted_at === null)
      .sort((a, b) => b.client_updated_at.localeCompare(a.client_updated_at))
  },

  async upsert(task: LocalTask): Promise<LocalTask> {
    const nowIso = new Date().toISOString()
    const completedAt =
      task.status === 'done' ? (task.completed_at ?? nowIso) : null

    const updated: LocalTask = {
      ...task,
      completed_at: completedAt,
      client_updated_at: nowIso,
      deleted_at: null,
    }

    await keiroDb.tasks.put(updated)
    await enqueueOfflineMutation({
      entity_type: 'task',
      entity_id: updated.id,
      operation: 'upsert',
      payload: {
        title: updated.title,
        description: updated.description,
        status: updated.status,
        priority: updated.priority,
        due_date: updated.due_date,
        completed_at: updated.completed_at,
      },
      client_updated_at: updated.client_updated_at,
    })

    return updated
  },

  async updateStatus(id: string, status: LocalTask['status']): Promise<LocalTask | null> {
    const existing = await keiroDb.tasks.get(id)
    if (!existing) return null
    return this.upsert({
      ...existing,
      status,
      completed_at: status === 'done' ? new Date().toISOString() : null,
    })
  },

  async softDelete(id: string): Promise<void> {
    const existing = await keiroDb.tasks.get(id)
    if (!existing) return

    const nowIso = new Date().toISOString()
    await keiroDb.tasks.put({
      ...existing,
      deleted_at: nowIso,
      client_updated_at: nowIso,
    })

    await enqueueOfflineMutation({
      entity_type: 'task',
      entity_id: id,
      operation: 'delete',
      payload: {},
      client_updated_at: nowIso,
    })
  },
}
