import Dexie, { type EntityTable } from 'dexie'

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

export interface SyncQueueMutation {
  mutation_id: string
  entity_type: 'time_log' | 'standup_entry' | 'dev_note' | 'internship_profile'
  entity_id: string
  operation: 'upsert' | 'delete'
  payload: Record<string, unknown>
  client_updated_at: string
  created_at: string
}

export class KeiroOfflineDatabase extends Dexie {
  time_logs!: EntityTable<LocalTimeLog, 'id'>
  standup_entries!: EntityTable<LocalStandupEntry, 'id'>
  dev_notes!: EntityTable<LocalDevNote, 'id'>
  sync_queue!: EntityTable<SyncQueueMutation, 'mutation_id'>

  constructor() {
    super('keiro_offline_v1')

    this.version(1).stores({
      time_logs: 'id, work_date, client_updated_at, deleted_at',
      standup_entries: 'id, entry_date, client_updated_at, deleted_at',
      dev_notes: 'id, category, is_pinned, client_updated_at, deleted_at',
      sync_queue: 'mutation_id, entity_type, entity_id, created_at',
    })
  }
}

export const keiroDb = new KeiroOfflineDatabase()
