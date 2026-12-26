import type { SyncQueueMutation } from '@/db/keiro-db'

export interface OutboxEntityBucket {
  entityType: SyncQueueMutation['entity_type']
  label: string
  singular: string
  route: string
  count: number
  upserts: number
  deletes: number
}

export interface OutboxSummary {
  totalMutations: number
  buckets: OutboxEntityBucket[]
  headline: string
}

const ENTITY_ORDER: ReadonlyArray<{
  type: SyncQueueMutation['entity_type']
  label: string
  singular: string
  route: string
}> = [
  { type: 'time_log', label: 'Shifts', singular: 'shift', route: '/dtr' },
  { type: 'task', label: 'Tasks', singular: 'task', route: '/tasks' },
  { type: 'standup_entry', label: 'Standups', singular: 'standup', route: '/standups' },
  { type: 'dev_note', label: 'Notes', singular: 'note', route: '/notes' },
  { type: 'internship_profile', label: 'Settings', singular: 'setting', route: '/settings' },
]

/**
 * Groups pending IndexedDB sync_queue mutations by entity type into plain-English buckets
 * so interns can see exactly what is waiting to upload while offline.
 */
export function summarizeSyncOutbox(mutations: SyncQueueMutation[]): OutboxSummary {
  const counts = new Map<
    SyncQueueMutation['entity_type'],
    { entityIds: Set<string>; upserts: number; deletes: number }
  >()

  for (const mutation of mutations) {
    let entry = counts.get(mutation.entity_type)
    if (!entry) {
      entry = { entityIds: new Set<string>(), upserts: 0, deletes: 0 }
      counts.set(mutation.entity_type, entry)
    }
    entry.entityIds.add(mutation.entity_id)
    if (mutation.operation === 'delete') {
      entry.deletes += 1
    } else {
      entry.upserts += 1
    }
  }

  const buckets: OutboxEntityBucket[] = []
  for (const meta of ENTITY_ORDER) {
    const stat = counts.get(meta.type)
    if (!stat || stat.entityIds.size === 0) continue

    buckets.push({
      entityType: meta.type,
      label: meta.label,
      singular: meta.singular,
      route: meta.route,
      count: stat.entityIds.size,
      upserts: stat.upserts,
      deletes: stat.deletes,
    })
  }

  if (buckets.length === 0) {
    return {
      totalMutations: mutations.length,
      buckets: [],
      headline: 'All changes uploaded',
    }
  }

  const phraseParts = buckets.map(
    (b) => `${b.count} ${b.count === 1 ? b.singular : b.label.toLowerCase()}`,
  )

  return {
    totalMutations: mutations.length,
    buckets,
    headline: `${phraseParts.join(' · ')} waiting to upload`,
  }
}

/**
 * Formats an ISO timestamp into a clean plain-English relative sync label.
 */
export function formatRelativeSyncTime(iso: string | null, nowMs = Date.now()): string {
  if (!iso) return 'Not synced yet'

  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return 'Not synced yet'

  const diffSeconds = Math.max(0, Math.floor((nowMs - parsed.getTime()) / 1000))
  if (diffSeconds < 45) return 'Just now'

  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) return `${diffMinutes}m ago`

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours}h ago`

  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
