import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const countMock = vi.fn<() => Promise<number>>()
const runFullSyncMock = vi.fn()

vi.mock('@/db/keiro-db', () => ({
  keiroDb: {
    sync_queue: {
      count: () => countMock(),
    },
  },
}))

vi.mock('@/db/sync-client', () => ({
  runFullOfflineSync: () => runFullSyncMock(),
}))

import { useSyncStore } from '../src/stores/sync'

describe('useSyncStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    countMock.mockReset()
    runFullSyncMock.mockReset()
  })

  it('refreshes pending outbox count from IndexedDB', async () => {
    countMock.mockResolvedValueOnce(3)
    const store = useSyncStore()

    await store.refreshPendingCount()

    expect(store.pendingCount).toBe(3)
  })

  it('skips syncing while offline but keeps pending count updated', async () => {
    countMock.mockResolvedValueOnce(2)
    const store = useSyncStore()
    store.isOnline = false

    await store.syncNow()

    expect(runFullSyncMock).not.toHaveBeenCalled()
    expect(store.pendingCount).toBe(2)
  })

  it('syncs when online, sets lastSyncedAt, and clears pending count', async () => {
    countMock.mockResolvedValueOnce(2).mockResolvedValueOnce(0)
    runFullSyncMock.mockResolvedValueOnce({ ok: true, pushedCount: 2, pulledCount: 1 })
    const store = useSyncStore()
    store.isOnline = true

    await store.syncNow()

    expect(runFullSyncMock).toHaveBeenCalledTimes(1)
    expect(store.isSyncing).toBe(false)
    expect(store.pendingCount).toBe(0)
    expect(store.lastError).toBeNull()
    expect(store.lastSyncedAt).not.toBeNull()
  })

  it('captures error message when sync fails', async () => {
    countMock.mockResolvedValueOnce(1).mockResolvedValueOnce(1)
    runFullSyncMock.mockResolvedValueOnce({
      ok: false,
      pushedCount: 0,
      pulledCount: 0,
      errorMessage: 'API unreachable',
    })
    const store = useSyncStore()
    store.isOnline = true

    await store.syncNow()

    expect(store.isSyncing).toBe(false)
    expect(store.lastError).toBe('API unreachable')
    expect(store.pendingCount).toBe(1)
  })
})
