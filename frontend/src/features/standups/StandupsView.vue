<script setup lang="ts">
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  Flame,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import CountUp from '@/components/motion/CountUp.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import DatePicker from '@/components/shared/DatePicker.vue'
import EmptyState from '@/components/shared/EmptyState.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { LocalStandupEntry } from '@/db/keiro-db'
import { standupRepo, taskRepo } from '@/db/repositories'
import { calculateStandupStreak } from '@/lib/analytics'
import { downloadStandupMarkdown, formatStandupForClipboard } from '@/lib/reports'
import { buildStandupAutofillFromTasks } from '@/lib/tasks'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
const entries = ref<LocalStandupEntry[]>([])
const searchQuery = ref<string>('')
const copiedId = ref<string | null>(null)
const exporting = ref<boolean>(false)

const todayStr = getWorkDateInTimezone(
  new Date(),
  authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)

// Unified New / Edit Standup dialog state
const formDialogOpen = ref<boolean>(false)
const editingId = ref<string | null>(null)
const formDate = ref<string>(todayStr)
const formYesterday = ref<string>('')
const formToday = ref<string>('')
const formBlockers = ref<string>('')

// Delete confirmation dialog state
const deleteDialogOpen = ref<boolean>(false)
const deleteTarget = ref<LocalStandupEntry | null>(null)

function formatDisplayDate(isoDate: string): { main: string; weekday: string } {
  const d = new Date(`${isoDate}T12:00:00`)
  if (Number.isNaN(d.getTime())) {
    return { main: isoDate, weekday: '' }
  }
  return {
    main: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
  }
}

const isEditing = computed<boolean>(() => editingId.value !== null)

const existingForFormDate = computed<LocalStandupEntry | null>(() => {
  const match = entries.value.find((e) => e.entry_date === formDate.value) ?? null
  if (!match) return null
  if (editingId.value && match.id === editingId.value) return null
  return match
})

const streak = computed<number>(() => calculateStandupStreak(entries.value, todayStr))

const hasTodayStandup = computed<boolean>(() =>
  entries.value.some((entry) => entry.entry_date === todayStr),
)

const filteredEntries = computed<LocalStandupEntry[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return entries.value
  return entries.value.filter(
    (entry) =>
      entry.entry_date.includes(q) ||
      formatDisplayDate(entry.entry_date).main.toLowerCase().includes(q) ||
      entry.yesterday.toLowerCase().includes(q) ||
      entry.today.toLowerCase().includes(q) ||
      entry.blockers.toLowerCase().includes(q),
  )
})

const deleteDescription = computed<string>(() => {
  if (!deleteTarget.value) {
    return "This standup will be permanently removed. This can't be undone."
  }
  const { main } = formatDisplayDate(deleteTarget.value.entry_date)
  return `Remove your standup from ${main}. This can't be undone.`
})

function openNewDialog(): void {
  editingId.value = null
  formDate.value = todayStr
  const existingToday = entries.value.find((e) => e.entry_date === todayStr)
  if (existingToday) {
    editingId.value = existingToday.id
    formYesterday.value = existingToday.yesterday
    formToday.value = existingToday.today
    formBlockers.value = existingToday.blockers
  } else {
    formYesterday.value = ''
    formToday.value = ''
    formBlockers.value = ''
  }
  formDialogOpen.value = true
}

function openEditDialog(entry: LocalStandupEntry): void {
  editingId.value = entry.id
  formDate.value = entry.entry_date
  formYesterday.value = entry.yesterday
  formToday.value = entry.today
  formBlockers.value = entry.blockers
  formDialogOpen.value = true
}

async function handleFillFromTasks(): Promise<void> {
  const activeTasks = await taskRepo.listActive()
  const filled = buildStandupAutofillFromTasks(activeTasks)

  if (filled.completedCount === 0 && filled.activeCount === 0) {
    toast.info('No tasks on your board yet. Add tasks first to auto-fill.')
    return
  }

  if (filled.yesterday) {
    formYesterday.value = filled.yesterday
  }
  if (filled.today) {
    formToday.value = filled.today
  }

  toast.success(
    `Filled from ${filled.completedCount} completed and ${filled.activeCount} active ${filled.activeCount === 1 ? 'task' : 'tasks'}.`,
  )
}

async function loadEntries(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  entries.value = await standupRepo.listActive()
  loading.value = false
}

async function handleSaveForm(): Promise<void> {
  if (!formYesterday.value.trim() && !formToday.value.trim()) {
    toast.error('Fill in at least Yesterday or Today before saving.')
    return
  }

  // Keep one standup per calendar date (matches PostgreSQL UNIQUE(user_id, entry_date))
  const duplicateForDate = entries.value.find((e) => e.entry_date === formDate.value)
  const targetId = editingId.value ?? duplicateForDate?.id ?? crypto.randomUUID()
  const wasUpdate = Boolean(editingId.value || duplicateForDate)

  await standupRepo.upsert({
    id: targetId,
    entry_date: formDate.value,
    yesterday: formYesterday.value.trim(),
    today: formToday.value.trim(),
    blockers: formBlockers.value.trim(),
    client_updated_at: new Date().toISOString(),
    deleted_at: null,
  })

  formDialogOpen.value = false
  toast.success(wasUpdate ? 'Standup updated.' : 'Standup saved.')
  await loadEntries()
  void syncStore.syncNow()
}

async function handleCopyStandup(entry: LocalStandupEntry): Promise<void> {
  await navigator.clipboard.writeText(formatStandupForClipboard(entry))
  copiedId.value = entry.id
  toast.success('Copied update to clipboard.')
  setTimeout(() => {
    if (copiedId.value === entry.id) {
      copiedId.value = null
    }
  }, 1600)
}

async function handleExportMarkdownFile(): Promise<void> {
  if (!syncStore.isOnline) {
    toast.error('Connect to the internet to download your monthly summary.')
    return
  }

  exporting.value = true
  await syncStore.syncNow()
  const ok = await downloadStandupMarkdown(`${todayStr.slice(0, 8)}01`, todayStr)
  exporting.value = false

  if (ok) {
    toast.success('Standup summary downloaded.')
  } else {
    toast.error('Unable to download summary right now.')
  }
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value
  if (!target) return
  deleteDialogOpen.value = false
  await new Promise((resolve) => setTimeout(resolve, 130))
  await standupRepo.softDelete(target.id)
  toast.success('Standup deleted.')
  await loadEntries()
  void syncStore.syncNow()
}

function handleRouteActionQuery(): void {
  if (route.query.action === 'new') {
    openNewDialog()
    void router.replace({ path: '/standups', query: {} })
  }
}

watch(
  () => route.query.action,
  (nextAction) => {
    if (nextAction === 'new') {
      handleRouteActionQuery()
    }
  },
)

onMounted(() => {
  void loadEntries(true)
  handleRouteActionQuery()
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Daily Standups"
      subtitle="Log what you finished, what's next, and any blockers — works offline."
    >
      <template #actions>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button
              type="button"
              variant="outline"
              size="sm"
              :disabled="exporting"
              class="cursor-pointer"
              @click="handleExportMarkdownFile"
            >
              <Download class="h-3.5 w-3.5" />
              {{ exporting ? 'Exporting...' : 'Export Summary' }}
            </Button>
          </TooltipTrigger>
          <TooltipContent class="text-xs">
            Download this month's standups as a file
          </TooltipContent>
        </Tooltip>

        <Button
          type="button"
          size="sm"
          class="cursor-pointer active:scale-[0.98]"
          @click="openNewDialog"
        >
          <Plus class="h-3.5 w-3.5" />
          New Standup
        </Button>
      </template>
    </PageHeader>

    <!-- Compact Standup Overview Card (matches Daily Time Record's SpotlightCard summary) -->
    <section
      v-if="loading"
      class="rounded-xl border border-border bg-card p-5"
      aria-label="Loading standup stats"
    >
      <div class="grid grid-cols-3 gap-4">
        <div v-for="idx in 3" :key="idx" class="space-y-1.5">
          <Skeleton class="h-3 w-20" />
          <Skeleton class="h-6 w-24" />
        </div>
      </div>
    </section>

    <SpotlightCard v-else class="bg-gradient-to-t from-card via-card to-card/60">
      <div class="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3 sm:divide-x sm:divide-border/70">
        <div class="space-y-1">
          <p class="text-xs text-muted-foreground">Today's Status</p>
          <div class="flex items-center gap-2">
            <span
              class="size-2 rounded-full"
              :class="hasTodayStandup ? 'bg-status-synced' : 'bg-muted-foreground/40'"
            />
            <span class="font-heading text-sm font-semibold text-foreground">
              {{ hasTodayStandup ? 'Logged for today' : 'Not logged yet' }}
            </span>
          </div>
        </div>

        <div class="space-y-1 sm:pl-5">
          <p class="text-xs text-muted-foreground">Current Streak</p>
          <p class="flex items-center gap-1.5 font-mono text-base font-semibold text-foreground tabular-nums">
            <Flame class="size-4 text-muted-foreground" />
            <CountUp :to="streak" />
            <span class="text-xs font-normal text-muted-foreground">
              {{ streak === 1 ? 'day' : 'days' }}
            </span>
          </p>
        </div>

        <div class="space-y-1 sm:pl-5">
          <p class="text-xs text-muted-foreground">Total Standups</p>
          <p class="font-mono text-base font-semibold text-foreground tabular-nums">
            <CountUp :to="entries.length" />
            <span class="ml-1.5 text-xs font-normal text-muted-foreground">
              {{ entries.length === 1 ? 'entry' : 'entries' }}
            </span>
          </p>
        </div>
      </div>
    </SpotlightCard>

    <!-- Standup History Card -->
    <section class="rounded-xl border border-border bg-card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <div class="flex items-center gap-2">
          <h2 class="font-heading text-sm font-semibold">Standup History</h2>
          <span v-if="!loading" class="font-mono text-xs text-muted-foreground tabular-nums">
            {{ filteredEntries.length }} {{ filteredEntries.length === 1 ? 'entry' : 'entries' }}
          </span>
        </div>

        <div v-if="!loading && entries.length > 0" class="relative w-full sm:max-w-xs">
          <Search class="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            type="search"
            placeholder="Search standups..."
            class="h-8 bg-background pl-8 text-xs"
          />
        </div>
      </div>

      <Transition name="keiro-page" mode="out-in">
        <div v-if="loading" key="loading" class="p-4 space-y-3" aria-label="Loading standups">
          <article
            v-for="idx in 2"
            :key="idx"
            class="rounded-xl border border-border bg-background/50 p-5 space-y-4"
          >
            <div class="flex items-center justify-between border-b border-border pb-3">
              <Skeleton class="h-4 w-32" />
              <div class="flex items-center gap-2">
                <Skeleton class="h-7 w-16 rounded-md" />
                <Skeleton class="h-7 w-7 rounded-md" />
                <Skeleton class="h-7 w-7 rounded-md" />
              </div>
            </div>
            <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div v-for="col in 3" :key="col" class="space-y-2">
                <Skeleton class="h-3 w-16" />
                <Skeleton class="h-3.5 w-full" />
                <Skeleton class="h-3.5 w-2/3" />
              </div>
            </div>
          </article>
        </div>

        <div v-else-if="entries.length === 0" key="empty" class="p-4">
          <EmptyState
            title="No standups yet"
            description="Click New Standup to log your first daily check-in — it saves offline and syncs automatically."
          >
            <template #icon><CheckSquare class="h-4 w-4" /></template>
            <template #action>
              <Button type="button" size="sm" class="cursor-pointer" @click="openNewDialog">
                <Plus class="h-3.5 w-3.5" />
                New Standup
              </Button>
            </template>
          </EmptyState>
        </div>

        <div
          v-else
          key="feed"
          v-auto-animate="{ duration: 220, easing: 'ease-out' }"
          class="divide-y divide-border"
        >
          <article
            v-for="entry in filteredEntries"
            :key="entry.id"
            class="p-5 space-y-4 transition-colors hover:bg-accent/25"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="font-heading text-sm font-semibold text-foreground tabular-nums">
                  {{ formatDisplayDate(entry.entry_date).main }}
                </span>
                <span class="font-mono text-xs text-muted-foreground">
                  {{ formatDisplayDate(entry.entry_date).weekday }}
                </span>
                <Badge
                  v-if="entry.entry_date === todayStr"
                  variant="secondary"
                  class="px-1.5 py-0 font-mono text-[10px]"
                >
                  Today
                </Badge>
              </div>

              <div class="flex items-center gap-1">
                <Tooltip>
                  <TooltipTrigger as-child>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      class="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                      @click="handleCopyStandup(entry)"
                    >
                      <Check v-if="copiedId === entry.id" class="h-3 w-3 text-status-synced" />
                      <Copy v-else class="h-3 w-3" />
                      {{ copiedId === entry.id ? 'Copied' : 'Copy' }}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent class="text-xs">
                    Copy clean update ready to paste anywhere
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger as-child>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Edit standup"
                      class="text-muted-foreground hover:text-foreground cursor-pointer"
                      @click="openEditDialog(entry)"
                    >
                      <Pencil class="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent class="text-xs">Edit standup</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger as-child>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete standup"
                      class="text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                      @click="
                        () => {
                          deleteTarget = entry
                          deleteDialogOpen = true
                        }
                      "
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent class="text-xs">Delete standup</TooltipContent>
                </Tooltip>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
              <div class="space-y-1">
                <p class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Yesterday
                </p>
                <p class="whitespace-pre-line text-foreground leading-relaxed">
                  {{ entry.yesterday || '—' }}
                </p>
              </div>
              <div class="space-y-1">
                <p class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Today
                </p>
                <p class="whitespace-pre-line text-foreground leading-relaxed">
                  {{ entry.today || '—' }}
                </p>
              </div>
              <div class="space-y-1">
                <p class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Blockers
                </p>
                <p class="whitespace-pre-line text-muted-foreground leading-relaxed">
                  {{ entry.blockers || 'None' }}
                </p>
              </div>
            </div>
          </article>

          <div v-if="filteredEntries.length === 0" class="p-4">
            <EmptyState
              title="No matching standups"
              description="Try a different keyword or clear the search box."
            >
              <template #icon><Search class="h-4 w-4" /></template>
            </EmptyState>
          </div>
        </div>
      </Transition>
    </section>

    <!-- New / Edit Standup Dialog (identical pattern to Log Past Shift / Edit Shift) -->
    <Dialog v-model:open="formDialogOpen">
      <DialogContent class="sm:max-w-lg border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle class="font-heading text-base font-semibold">
            {{ isEditing ? 'Edit Standup' : 'New Standup' }}
          </DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            {{
              isEditing
                ? `Update your daily check-in for ${formatDisplayDate(formDate).main}.`
                : 'Log what you finished, what you plan to do next, and any blockers.'
            }}
          </DialogDescription>
        </DialogHeader>

        <form class="space-y-4" @submit.prevent="handleSaveForm">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <div class="flex-1 min-w-[160px] space-y-1.5">
              <Label for="std-date" class="text-xs text-muted-foreground">Date</Label>
              <DatePicker id="std-date" v-model="formDate" aria-label="Standup date" />
            </div>

            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="h-9 px-3 text-xs cursor-pointer"
                  @click="handleFillFromTasks"
                >
                  <Sparkles class="h-3.5 w-3.5" />
                  Fill from Tasks
                </Button>
              </TooltipTrigger>
              <TooltipContent class="text-xs">
                Auto-fill Yesterday from Done tasks and Today from In Progress tasks
              </TooltipContent>
            </Tooltip>
          </div>
          <p v-if="existingForFormDate" class="-mt-2 text-[11px] text-muted-foreground">
            You already have an update for {{ formatDisplayDate(formDate).main }} — saving will update it.
          </p>

          <div class="space-y-1.5">
            <Label for="std-yesterday" class="text-xs text-muted-foreground">Yesterday</Label>
            <Textarea
              id="std-yesterday"
              v-model="formYesterday"
              rows="3"
              placeholder="What did you finish or learn yesterday?"
              class="bg-background text-sm"
            />
          </div>

          <div class="space-y-1.5">
            <Label for="std-today" class="text-xs text-muted-foreground">Today</Label>
            <Textarea
              id="std-today"
              v-model="formToday"
              rows="3"
              placeholder="What are you working on today?"
              class="bg-background text-sm"
            />
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="std-blockers" class="text-xs text-muted-foreground">Blockers</Label>
              <span class="text-[11px] text-muted-foreground/70">Optional</span>
            </div>
            <Textarea
              id="std-blockers"
              v-model="formBlockers"
              rows="2"
              placeholder="Anything slowing you down? Leave blank if none."
              class="bg-background text-sm"
            />
          </div>

          <DialogFooter class="gap-2 sm:gap-2">
            <Button type="button" variant="outline" size="sm" class="cursor-pointer" @click="formDialogOpen = false">
              Cancel
            </Button>
            <Button type="submit" size="sm" class="cursor-pointer">
              {{ isEditing ? 'Save Changes' : 'Save Standup' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete this standup?"
      :description="deleteDescription"
      confirm-label="Delete"
      @confirm="confirmDelete"
    />
  </BlurFade>
</template>
