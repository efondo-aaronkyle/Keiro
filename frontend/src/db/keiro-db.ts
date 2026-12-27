import Dexie, { type EntityTable } from 'dexie'

export type ExcludedDayType = 'holiday' | 'school' | 'leave'

export interface ExcludedDayEntry {
  date: string
  type: ExcludedDayType
  label: string
}

export interface LocalInternshipProfile {
  id: string
  company_name: string
  supervisor_name: string
  role_title: string
  required_minutes: number
  default_break_minutes: number
  timezone: string
  start_date: string | null
  excluded_dates?: ExcludedDayEntry[]
  client_updated_at: string
}

export interface LocalTimeLog {
  id: string
  work_date: string
  clock_in_at: string
  clock_out_at: string | null
  break_minutes: number
  duration_minutes: number
  shift_type: 'regular' | 'overtime'
  summary_note: string
  client_updated_at: string
  deleted_at: string | null
}

export interface LocalStandupEntry {
  id: string
  entry_date: string
  yesterday: string
  today: string
  blockers: string
  client_updated_at: string
  deleted_at: string | null
}

export interface LocalDevNote {
  id: string
  title: string
  category: 'bug' | 'til' | 'snippet' | 'architecture'
  content_markdown: string
  is_pinned: boolean
  client_updated_at: string
  deleted_at: string | null
}

export interface LocalTask {
  id: string
  title: string
  description: string
  status: 'todo' | 'in_progress' | 'done'
  priority: 'low' | 'medium' | 'high'
  due_date: string | null
  completed_at: string | null
  client_updated_at: string
  deleted_at: string | null
}

export interface SyncQueueMutation {
  mutation_id: string
  entity_type: 'time_log' | 'standup_entry' | 'dev_note' | 'internship_profile' | 'task'
  entity_id: string
  operation: 'upsert' | 'delete'
  payload: Record<string, unknown>
  client_updated_at: string
  created_at: string
}

export interface SyncMetaRecord {
  key: string
  value: string
}

export class KeiroOfflineDatabase extends Dexie {
  internship_profiles!: EntityTable<LocalInternshipProfile, 'id'>
  time_logs!: EntityTable<LocalTimeLog, 'id'>
  standup_entries!: EntityTable<LocalStandupEntry, 'id'>
  dev_notes!: EntityTable<LocalDevNote, 'id'>
  tasks!: EntityTable<LocalTask, 'id'>
  sync_queue!: EntityTable<SyncQueueMutation, 'mutation_id'>
  sync_meta!: EntityTable<SyncMetaRecord, 'key'>

  constructor() {
    super('keiro_offline_v1')

    this.version(2).stores({
      internship_profiles: 'id, client_updated_at',
      time_logs: 'id, work_date, client_updated_at, deleted_at',
      standup_entries: 'id, entry_date, client_updated_at, deleted_at',
      dev_notes: 'id, category, is_pinned, client_updated_at, deleted_at',
      sync_queue: 'mutation_id, entity_type, entity_id, created_at',
      sync_meta: 'key',
    })

    this.version(3).stores({
      internship_profiles: 'id, client_updated_at',
      time_logs: 'id, work_date, client_updated_at, deleted_at',
      standup_entries: 'id, entry_date, client_updated_at, deleted_at',
      dev_notes: 'id, category, is_pinned, client_updated_at, deleted_at',
      tasks: 'id, status, priority, due_date, client_updated_at, deleted_at',
      sync_queue: 'mutation_id, entity_type, entity_id, created_at',
      sync_meta: 'key',
    })
  }

  async clearAllLocalData(): Promise<void> {
    await this.transaction(
      'rw',
      [
        this.internship_profiles,
        this.time_logs,
        this.standup_entries,
        this.dev_notes,
        this.tasks,
        this.sync_queue,
        this.sync_meta,
      ],
      async () => {
        await Promise.all([
          this.internship_profiles.clear(),
          this.time_logs.clear(),
          this.standup_entries.clear(),
          this.dev_notes.clear(),
          this.tasks.clear(),
          this.sync_queue.clear(),
          this.sync_meta.clear(),
        ])
      },
    )
  }
}

export const keiroDb = new KeiroOfflineDatabase()
