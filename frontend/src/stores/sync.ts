import { defineStore } from 'pinia'
import { ref } from 'vue'
import { keiroDb } from '@/db/keiro-db'
import { runFullOfflineSync } from '@/db/sync-client'

export const useSyncStore = defineStore('sync', () => {
  const isOnline = ref<boolean>(navigator.onLine)
  const isSyncing = ref<boolean>(false)
  const pendingCount = ref<number>(0)
  const lastSyncedAt = ref<string | null>(null)
  const lastError = ref<string | null>(null)
  let listenersAttached = false

  async function refreshPendingCount(): Promise<void> {
    pendingCount.value = await keiroDb.sync_queue.count()
  }

  async function syncNow(): Promise<void> {
    await refreshPendingCount()

    if (!isOnline.value || isSyncing.value) {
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
    lastSyncedAt,
    lastError,
    refreshPendingCount,
    syncNow,
    initLifecycleListeners,
  }
})
