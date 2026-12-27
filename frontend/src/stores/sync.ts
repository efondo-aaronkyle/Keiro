import { defineStore } from 'pinia'
import { ref } from 'vue'
import { keiroDb, type SyncQueueMutation } from '@/db/keiro-db'
import { runFullOfflineSync } from '@/db/sync-client'

export const useSyncStore = defineStore('sync', () => {
  const isOnline = ref<boolean>(navigator.onLine)
  const isSyncing = ref<boolean>(false)
  const pendingCount = ref<number>(0)
  const pendingMutations = ref<SyncQueueMutation[]>([])
  const lastSyncedAt = ref<string | null>(null)
  const lastError = ref<string | null>(null)
  const storagePersisted = ref<boolean | null>(null)
  let listenersAttached = false
  let resyncQueued = false

  async function refreshPendingCount(): Promise<void> {
    pendingCount.value = await keiroDb.sync_queue.count()
  }

  async function refreshInspectorSnapshot(): Promise<void> {
    await refreshPendingCount()

    if (typeof keiroDb.sync_queue.toArray === 'function') {
      const items = await keiroDb.sync_queue.toArray()
      pendingMutations.value = items.sort((a, b) => a.created_at.localeCompare(b.created_at))
    }

    if (!lastSyncedAt.value && keiroDb.sync_meta && typeof keiroDb.sync_meta.get === 'function') {
      const cursor = await keiroDb.sync_meta.get('last_sync_cursor')
      if (cursor?.value) {
        lastSyncedAt.value = cursor.value
      }
    }

    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persisted === 'function'
    ) {
      try {
        storagePersisted.value = await navigator.storage.persisted()
      } catch {
        storagePersisted.value = null
      }
    }
  }

  async function syncNow(): Promise<void> {
    await refreshPendingCount()

    if (!isOnline.value) {
      return
    }

    if (isSyncing.value) {
      resyncQueued = true
      return
    }

    isSyncing.value = true
    lastError.value = null

    try {
      const summary = await runFullOfflineSync()

      if (summary.ok) {
        lastSyncedAt.value = new Date().toISOString()
      } else {
        lastError.value = summary.errorMessage ?? 'Sync failed.'
      }
    } finally {
      isSyncing.value = false
      await refreshPendingCount()
    }

    if (resyncQueued && isOnline.value && lastError.value === null) {
      resyncQueued = false
      await syncNow()
    } else {
      resyncQueued = false
    }
  }

  function initLifecycleListeners(): void {
    if (listenersAttached) {
      return
    }
    listenersAttached = true

    void refreshPendingCount()

    window.addEventListener('online', () => {
      isOnline.value = true
      void syncNow()
    })

    window.addEventListener('offline', () => {
      isOnline.value = false
    })

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && isOnline.value) {
        void syncNow()
      }
    })
  }

  return {
    isOnline,
    isSyncing,
    pendingCount,
    pendingMutations,
    lastSyncedAt,
    lastError,
    storagePersisted,
    refreshPendingCount,
    refreshInspectorSnapshot,
    syncNow,
    initLifecycleListeners,
  }
})
