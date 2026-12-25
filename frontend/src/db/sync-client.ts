import { keiroDb, type SyncQueueMutation } from '@/db/keiro-db'
import { syncApi, type SyncPushMutationDto } from '@/lib/api-client'

const LAST_SYNC_CURSOR_KEY = 'last_sync_cursor'

export interface SyncRunSummary {
  ok: boolean
  pushedCount: number
  pulledCount: number
  errorMessage?: string
}

export async function enqueueOfflineMutation(input: {
  entity_type: SyncQueueMutation['entity_type']
  entity_id: string
  operation: SyncQueueMutation['operation']
  payload: Record<string, unknown>
  client_updated_at?: string
}): Promise<SyncQueueMutation> {
  const nowIso = new Date().toISOString()
  const mutation: SyncQueueMutation = {
    mutation_id: crypto.randomUUID(),
    entity_type: input.entity_type,
    entity_id: input.entity_id,
    operation: input.operation,
    payload: input.payload,
    client_updated_at: input.client_updated_at ?? nowIso,
    created_at: nowIso,
  }

  await keiroDb.sync_queue.put(mutation)

  return mutation
}

export async function flushSyncOutbox(): Promise<{ ok: boolean; pushedCount: number; errorMessage?: string }> {
  const queued = await keiroDb.sync_queue.orderBy('created_at').toArray()
  if (queued.length === 0) {
    return { ok: true, pushedCount: 0 }
  }

  const batch: SyncPushMutationDto[] = queued.map((item) => ({
    mutation_id: item.mutation_id,
    entity_type: item.entity_type,
    entity_id: item.entity_id,
    operation: item.operation,
    payload: item.payload,
    client_updated_at: item.client_updated_at,
  }))

  const response = await syncApi.push(batch)
  if (!response.ok) {
    return { ok: false, pushedCount: 0, errorMessage: response.error.message }
  }

  const processedIds = response.data.outcomes.map((o) => o.mutation_id)
  if (processedIds.length > 0) {
    await keiroDb.sync_queue.bulkDelete(processedIds)
  }

  return { ok: true, pushedCount: processedIds.length }
}

export async function pullServerDeltas(): Promise<{ ok: boolean; pulledCount: number; errorMessage?: string }> {
  const cursorRecord = await keiroDb.sync_meta.get(LAST_SYNC_CURSOR_KEY)
  const response = await syncApi.pull(cursorRecord?.value ?? null)

  if (!response.ok) {
    return { ok: false, pulledCount: 0, errorMessage: response.error.message }
  }

  const { changes, server_time } = response.data
  let pulledCount = 0

  await keiroDb.transaction(
    'rw',
    [
      keiroDb.time_logs,
      keiroDb.standup_entries,
      keiroDb.dev_notes,
      keiroDb.internship_profiles,
      keiroDb.tasks,
      keiroDb.sync_meta,
    ],
    async () => {
      if (changes.time_log && changes.time_log.length > 0) {
        await keiroDb.time_logs.bulkPut(changes.time_log)
        pulledCount += changes.time_log.length
      }

      if (changes.standup_entry && changes.standup_entry.length > 0) {
        await keiroDb.standup_entries.bulkPut(changes.standup_entry)
        pulledCount += changes.standup_entry.length
      }

      if (changes.dev_note && changes.dev_note.length > 0) {
        await keiroDb.dev_notes.bulkPut(changes.dev_note)
        pulledCount += changes.dev_note.length
      }

      if (changes.internship_profile && changes.internship_profile.length > 0) {
        await keiroDb.internship_profiles.bulkPut(changes.internship_profile)
        pulledCount += changes.internship_profile.length
      }

      if (changes.task && changes.task.length > 0) {
        await keiroDb.tasks.bulkPut(changes.task)
        pulledCount += changes.task.length
      }

      await keiroDb.sync_meta.put({ key: LAST_SYNC_CURSOR_KEY, value: server_time })
    },
  )

  return { ok: true, pulledCount }
}

export async function runFullOfflineSync(): Promise<SyncRunSummary> {
  const pushResult = await flushSyncOutbox()
  if (!pushResult.ok) {
    return {
      ok: false,
      pushedCount: 0,
      pulledCount: 0,
      errorMessage: pushResult.errorMessage,
    }
  }

  const pullResult = await pullServerDeltas()
  if (!pullResult.ok) {
    return {
      ok: false,
      pushedCount: pushResult.pushedCount,
      pulledCount: 0,
      errorMessage: pullResult.errorMessage,
    }
  }

  return {
    ok: true,
    pushedCount: pushResult.pushedCount,
    pulledCount: pullResult.pulledCount,
  }
}
