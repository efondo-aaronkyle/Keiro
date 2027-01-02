<script setup lang="ts">
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  HardDrive,
  HelpCircle,
  ListTodo,
  RefreshCw,
  Settings,
  Wifi,
  WifiOff,
} from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { formatRelativeSyncTime, summarizeSyncOutbox } from '@/lib/sync-inspector'
import { useSyncStore } from '@/stores/sync'

const syncStore = useSyncStore()
const router = useRouter()

const open = ref<boolean>(false)
const nowTick = ref<number>(Date.now())
const justSynced = ref<boolean>(false)
let clockTimer: number | null = null
let confirmTimer: number | null = null

const label = computed<string>(() => {
  if (syncStore.isSyncing) {
    return 'Syncing...'
  }
  if (!syncStore.isOnline) {
    return syncStore.pendingCount > 0
      ? `Offline · ${syncStore.pendingCount} queued`
      : 'Offline'
  }
  if (syncStore.pendingCount > 0) {
    return `${syncStore.pendingCount} pending`
  }
  if (syncStore.lastError) {
    return 'Sync Retry'
  }
  return 'Synced'
})

const dotClass = computed<string>(() => {
  if (!syncStore.isOnline || syncStore.pendingCount > 0) {
    return 'bg-status-pending'
  }
  if (syncStore.lastError) {
    return 'bg-status-error'
  }
  return 'bg-status-synced'
})

const shouldPulseDot = computed<boolean>(
  () => !syncStore.isSyncing && (!syncStore.isOnline || syncStore.pendingCount > 0),
)

const statusHeading = computed<string>(() => {
  if (syncStore.isSyncing) return 'Syncing changes...'
  if (!syncStore.isOnline) return 'Offline Mode'
  return 'Connected'
})

const statusDescription = computed<string>(() => {
  if (syncStore.isSyncing) {
    return 'Uploading your latest changes to your account.'
  }
  if (!syncStore.isOnline) {
    return 'Everything you log stays saved safely on this device.'
  }
  return 'Your changes save here and sync automatically.'
})

const panelState = computed<'syncing' | 'queued' | 'synced'>(() => {
  if (syncStore.isSyncing) return 'syncing'
  if (syncStore.pendingCount > 0) return 'queued'
  return 'synced'
})

const outbox = computed(() => summarizeSyncOutbox(syncStore.pendingMutations))

const lastSyncedText = computed<string>(() => {
  const formatted = formatRelativeSyncTime(syncStore.lastSyncedAt, nowTick.value)
  return formatted === 'Not synced yet' ? 'Last synced · Not yet' : `Last synced · ${formatted}`
})

const deviceBackupLabel = computed<string>(() =>
  syncStore.storagePersisted === true ? 'Protected' : 'Saved on device',
)

const syncButtonVariant = computed<'default' | 'outline'>(() => {
  if (syncStore.isOnline && (syncStore.pendingCount > 0 || Boolean(syncStore.lastError))) {
    return 'default'
  }
  return 'outline'
})

const syncButtonKey = computed<string>(() => {
  if (syncStore.isSyncing) return 'syncing'
  if (!syncStore.isOnline) return 'offline'
  if (justSynced.value) return 'confirmed'
  if (syncStore.lastError) return 'retry'
  return 'idle'
})

async function handleSyncClick(): Promise<void> {
  justSynced.value = false
  if (confirmTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(confirmTimer)
    confirmTimer = null
  }

  await syncStore.syncNow()
  await syncStore.refreshInspectorSnapshot()
  nowTick.value = Date.now()

  if (!syncStore.lastError && syncStore.isOnline && typeof window !== 'undefined') {
    justSynced.value = true
    confirmTimer = window.setTimeout(() => {
      justSynced.value = false
      confirmTimer = null
    }, 1600)
  }
}

function openPendingRoute(routePath: string): void {
  open.value = false
  void router.push(routePath)
}

watch(open, (isOpen) => {
  if (isOpen) {
    nowTick.value = Date.now()
    void syncStore.refreshInspectorSnapshot()
    if (clockTimer === null && typeof window !== 'undefined') {
      clockTimer = window.setInterval(() => {
        nowTick.value = Date.now()
      }, 15_000)
    }
  } else {
    justSynced.value = false
    if (clockTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(clockTimer)
      clockTimer = null
    }
    if (confirmTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(confirmTimer)
      confirmTimer = null
    }
  }
})

watch(
  () => [syncStore.pendingCount, syncStore.isSyncing],
  () => {
    if (open.value) {
      void syncStore.refreshInspectorSnapshot()
    }
  },
)

onUnmounted(() => {
  if (clockTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(clockTimer)
    clockTimer = null
  }
  if (confirmTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(confirmTimer)
    confirmTimer = null
  }
})
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg border-[1.5px] border-ink px-3 py-1.5 text-xs font-semibold shadow-[1.5px_1.5px_0_0_var(--shadow-ink)] transition-all duration-150 cursor-pointer tabular-nums active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
        :class="
          open
            ? 'bg-primary text-primary-foreground'
            : 'bg-card text-foreground hover:bg-muted/70'
        "
        :title="syncStore.lastError ?? 'View sync status and offline queue'"
      >
        <RefreshCw v-if="syncStore.isSyncing" class="h-3 w-3 animate-spin text-foreground" aria-hidden="true" />
        <span v-else class="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
          <span
            v-if="shouldPulseDot"
            class="absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping motion-reduce:animate-none"
            :class="dotClass"
          />
          <span class="relative inline-flex h-2 w-2 rounded-full" :class="dotClass" />
        </span>
        <span>{{ label }}</span>
        <ChevronDown
          class="h-3 w-3 text-muted-foreground transition-transform duration-150"
          :class="open ? 'rotate-180 text-foreground' : ''"
          aria-hidden="true"
        />
      </button>
    </PopoverTrigger>

    <PopoverContent
      align="end"
      :side-offset="8"
      :collision-padding="12"
      aria-label="Sync status and offline queue"
      class="w-[316px] sm:w-[344px] border-border bg-card p-4 text-foreground shadow-xl"
    >
      <div class="space-y-3.5">
        <!-- Connection Status Header -->
        <div class="flex items-start gap-2.5">
          <div class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground">
            <RefreshCw v-if="syncStore.isSyncing" class="size-4 animate-spin text-foreground" />
            <Wifi v-else-if="syncStore.isOnline" class="size-4 text-foreground" />
            <WifiOff v-else class="size-4 text-status-pending" />
          </div>

          <div class="min-w-0 flex-1 space-y-0.5">
            <p class="font-heading text-sm font-semibold leading-tight text-foreground">
              {{ statusHeading }}
            </p>
            <p class="text-xs leading-snug text-muted-foreground">
              {{ statusDescription }}
            </p>
            <p class="pt-0.5 font-mono text-[11px] text-muted-foreground/80 tabular-nums">
              {{ lastSyncedText }}
            </p>
          </div>
        </div>

        <!-- Sync Error Alert (only if last sync failed) -->
        <div
          v-if="syncStore.lastError"
          role="alert"
          class="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
        >
          <AlertCircle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{{ syncStore.lastError }}</span>
        </div>

        <Separator class="bg-border/70" />

        <!-- Dynamic Sync / Outbox Status Panel -->
        <Transition name="keiro-page" mode="out-in">
          <!-- State 1: Actively Uploading -->
          <div
            v-if="panelState === 'syncing'"
            key="syncing"
            class="relative overflow-hidden rounded-lg bg-muted/45 p-3 space-y-2"
          >
            <div class="pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-border/60 motion-reduce:hidden">
              <motion.div
                class="h-full w-2/5 rounded-full bg-foreground/70"
                :initial="{ x: '-100%' }"
                :animate="{ x: '260%' }"
                :transition="{ repeat: Infinity, duration: 1.15, ease: 'easeInOut' }"
              />
            </div>

            <div class="flex items-start gap-2.5">
              <RefreshCw class="mt-0.5 h-4 w-4 shrink-0 animate-spin text-foreground" />
              <div class="space-y-0.5">
                <p class="text-xs font-medium text-foreground">Uploading changes...</p>
                <p class="text-[11px] text-muted-foreground">
                  Saving your offline updates to your account now.
                </p>
              </div>
            </div>
          </div>

          <!-- State 2: Offline / Waiting Queue Breakdown -->
          <div
            v-else-if="panelState === 'queued'"
            key="queued"
            class="rounded-lg bg-muted/45 p-3 space-y-2.5"
            aria-label="Pending offline changes"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs font-medium text-foreground">Waiting to sync</p>
              <Badge variant="secondary" class="font-mono text-[10px] tabular-nums">
                {{ syncStore.pendingCount }} saved offline
              </Badge>
            </div>

            <div
              v-if="outbox.buckets.length > 0"
              v-auto-animate="{ duration: 180, easing: 'ease-out' }"
              class="space-y-1"
            >
              <motion.div
                v-for="(bucket, idx) in outbox.buckets"
                :key="bucket.entityType"
                :initial="{ opacity: 0, y: 4 }"
                :animate="{ opacity: 1, y: 0 }"
                :transition="{ duration: 0.16, delay: idx * 0.03, ease: 'easeOut' }"
              >
                <button
                  type="button"
                  class="group flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-background/80 cursor-pointer"
                  @click="openPendingRoute(bucket.route)"
                >
                  <span class="flex items-center gap-2 text-foreground">
                    <Clock v-if="bucket.entityType === 'time_log'" class="h-3.5 w-3.5 text-muted-foreground" />
                    <ListTodo v-else-if="bucket.entityType === 'task'" class="h-3.5 w-3.5 text-muted-foreground" />
                    <CheckSquare v-else-if="bucket.entityType === 'standup_entry'" class="h-3.5 w-3.5 text-muted-foreground" />
                    <Code2 v-else-if="bucket.entityType === 'dev_note'" class="h-3.5 w-3.5 text-muted-foreground" />
                    <Settings v-else class="h-3.5 w-3.5 text-muted-foreground" />
                    <span class="font-medium">{{ bucket.label }}</span>
                  </span>

                  <span class="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                    <span>{{ bucket.count }} {{ bucket.count === 1 ? 'item' : 'items' }}</span>
                    <ChevronRight
                      class="h-3 w-3 text-muted-foreground/70 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </motion.div>
            </div>

            <p class="text-[11px] text-muted-foreground">
              {{
                syncStore.isOnline
                  ? 'Click Sync Now below to upload these right away.'
                  : 'Uploads automatically once you reconnect to the internet.'
              }}
            </p>
          </div>

          <!-- State 3: Everything Synced -->
          <div
            v-else
            key="synced"
            class="flex items-start gap-2.5 rounded-lg bg-muted/45 p-3"
          >
            <CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0 text-status-synced" />
            <div class="space-y-0.5">
              <p class="text-xs font-medium text-foreground">Everything is up to date</p>
              <p class="text-[11px] text-muted-foreground">
                All your work is backed up to your account.
              </p>
            </div>
          </div>
        </Transition>

        <!-- Device Backup Row with Plain-English Tooltip -->
        <div class="flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5 text-muted-foreground">
            <HardDrive class="h-3.5 w-3.5 shrink-0" />
            <span>Device backup</span>
            <TooltipProvider :delay-duration="150">
              <Tooltip>
                <TooltipTrigger as-child>
                  <button
                    type="button"
                    class="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:text-foreground cursor-pointer"
                    aria-label="About device backup"
                  >
                    <HelpCircle class="h-3 w-3" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" class="max-w-[230px] text-xs leading-snug">
                  Your entries stay safely stored in this browser even if you close the tab without internet.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-foreground/90">
            <span class="h-1.5 w-1.5 rounded-full bg-status-synced" aria-hidden="true" />
            {{ deviceBackupLabel }}
          </span>
        </div>

        <!-- Manual Sync Trigger -->
        <Button
          type="button"
          size="sm"
          :variant="syncButtonVariant"
          :disabled="!syncStore.isOnline || syncStore.isSyncing"
          class="w-full cursor-pointer active:scale-[0.98]"
          @click="handleSyncClick"
        >
          <Transition name="keiro-page" mode="out-in">
            <span
              v-if="syncButtonKey === 'syncing'"
              key="syncing"
              class="inline-flex items-center gap-2"
            >
              <RefreshCw class="h-3.5 w-3.5 animate-spin" />
              Syncing...
            </span>
            <span
              v-else-if="syncButtonKey === 'offline'"
              key="offline"
              class="inline-flex items-center gap-2"
            >
              <WifiOff class="h-3.5 w-3.5" />
              Waiting for Internet...
            </span>
            <span
              v-else-if="syncButtonKey === 'confirmed'"
              key="confirmed"
              class="inline-flex items-center gap-2"
            >
              <Check class="h-3.5 w-3.5 text-status-synced" />
              Up to date
            </span>
            <span
              v-else-if="syncButtonKey === 'retry'"
              key="retry"
              class="inline-flex items-center gap-2"
            >
              <RefreshCw class="h-3.5 w-3.5" />
              Retry Sync
            </span>
            <span
              v-else
              key="idle"
              class="inline-flex items-center gap-2"
            >
              <RefreshCw class="h-3.5 w-3.5" />
              Sync Now
            </span>
          </Transition>
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
