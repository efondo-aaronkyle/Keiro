import { describe, expect, it } from 'vitest'
import type { SyncQueueMutation } from '@/db/keiro-db'
import { formatRelativeSyncTime, summarizeSyncOutbox } from '@/lib/sync-inspector'

function makeMutation(
  entityType: SyncQueueMutation['entity_type'],
  entityId: string,
  operation: SyncQueueMutation['operation'] = 'upsert',
): SyncQueueMutation {
  return {
    mutation_id: crypto.randomUUID(),
    entity_type: entityType,
    entity_id: entityId,
    operation,
    payload: {},
    client_updated_at: '2026-12-26T10:00:00Z',
    created_at: '2026-12-26T10:00:00Z',
  }
}

describe('sync queue inspector helpers', () => {
  it('groups queued mutations by entity type and deduplicates multiple edits to the same record', () => {
    const mutations: SyncQueueMutation[] = [
      makeMutation('time_log', 'shift-1'),
      makeMutation('task', 'task-1'),
      makeMutation('task', 'task-1'), // second edit to same task
      makeMutation('task', 'task-2'),
      makeMutation('dev_note', 'note-1', 'delete'),
    ]

    const summary = summarizeSyncOutbox(mutations)
    expect(summary.totalMutations).toBe(5)
    expect(summary.buckets).toHaveLength(3)
    expect(summary.buckets[0]).toMatchObject({ label: 'Shifts', count: 1, route: '/dtr' })
    expect(summary.buckets[1]).toMatchObject({ label: 'Tasks', count: 2, route: '/tasks' })
    expect(summary.buckets[2]).toMatchObject({
      label: 'Notes',
      count: 1,
      deletes: 1,
      route: '/notes',
    })
    expect(summary.headline).toBe('1 shift · 2 tasks · 1 note waiting to upload')
  })

  it('returns clean empty state when no mutations are queued', () => {
    const summary = summarizeSyncOutbox([])
    expect(summary.totalMutations).toBe(0)
    expect(summary.buckets).toEqual([])
    expect(summary.headline).toBe('All changes uploaded')
  })

  it('formats relative sync timestamps cleanly', () => {
    const now = new Date('2026-12-26T12:00:00Z').getTime()
    expect(formatRelativeSyncTime(null, now)).toBe('Not synced yet')
    expect(formatRelativeSyncTime('2026-12-26T11:59:40Z', now)).toBe('Just now')
    expect(formatRelativeSyncTime('2026-12-26T11:55:00Z', now)).toBe('5m ago')
    expect(formatRelativeSyncTime('2026-12-26T09:00:00Z', now)).toBe('3h ago')
  })
})
