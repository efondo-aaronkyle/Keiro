<script setup lang="ts">
import {
  Award,
  CheckSquare,
  Clock,
  Code2,
  Coffee,
  CornerDownLeft,
  Download,
  FilePlus2,
  FileText,
  LayoutGrid,
  ListTodo,
  MessageSquarePlus,
  MessageSquareShare,
  Monitor,
  Moon,
  Play,
  PlusSquare,
  RefreshCw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { LocalDevNote, LocalStandupEntry, LocalTask } from '@/db/keiro-db'
import { devNoteRepo, standupRepo, taskRepo } from '@/db/repositories'
import { buildLocalBackupSnapshot, downloadBackupFile } from '@/lib/backup'
import {
  formatStandupForChat,
  formatStandupShortDate,
  getStandupFormatLabel,
  preferredStandupFormat,
} from '@/lib/standup-formatter'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { useThemeStore, type ThemePreference } from '@/stores/theme'
import { getWorkDateInTimezone, useTimerStore } from '@/stores/timer'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const router = useRouter()
const authStore = useAuthStore()
const syncStore = useSyncStore()
const themeStore = useThemeStore()
const timerStore = useTimerStore()

const query = ref<string>('')
const activeIndex = ref<number>(0)
const inputRef = ref<HTMLInputElement | null>(null)
const listContainerRef = ref<HTMLElement | null>(null)
const notes = ref<LocalDevNote[]>([])
const tasks = ref<LocalTask[]>([])
const latestStandup = ref<LocalStandupEntry | null>(null)

type CommandGroupName = 'Quick Actions' | 'Navigate' | 'Saved Notes' | 'Tasks'
type CommandIconName =
  | 'clock-action'
  | 'break-action'
  | 'new-task'
  | 'new-standup'
  | 'copy-standup'
  | 'new-note'
  | 'theme'
  | 'backup'
  | 'sync'
  | 'overview'
  | 'dtr'
  | 'tasks'
  | 'standups'
  | 'notes'
  | 'reports'
  | 'summary'
  | 'settings'
  | 'note-item'
  | 'task-item'

interface CommandItem {
  id: string
  group: CommandGroupName
  label: string
  hint: string
  keywords?: string
  icon: CommandIconName
  action: () => void
}

const timezone = computed<string>(
  () => authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)

const themeLabel = computed<string>(() => {
  if (themeStore.preference === 'light') return 'Light'
  if (themeStore.preference === 'dark') return 'Dark'
  return 'System'
})

function cycleThemeWithToast(): void {
  const order: ThemePreference[] = ['system', 'light', 'dark']
  const idx = order.indexOf(themeStore.preference)
  const next = order[(idx + 1) % order.length] ?? 'dark'
  themeStore.setTheme(next)
  const label = next === 'system' ? 'System' : next === 'light' ? 'Light' : 'Dark'
  toast.success(`Theme switched to ${label}.`, { id: 'palette-theme' })
}

async function runQuickClockAction(): Promise<void> {
  if (timerStore.isClockedIn) {
    await router.push('/dtr')
    return
  }
  await timerStore.clockIn(
    timezone.value,
    authStore.user?.internship_profile?.default_break_minutes ?? 60,
  )
  toast.success('Clocked in.')
  await router.push('/')
}

function runQuickBreakToggle(): void {
  if (!timerStore.isClockedIn) return
  if (timerStore.isOnBreak) {
    timerStore.resumeWork()
    toast.success('Back to work. Break time saved to this shift.')
  } else {
    timerStore.startBreak()
    toast.success('Break started. Work timer paused.')
  }
}

async function runCopyTodayStandup(): Promise<void> {
  const todayStr = getWorkDateInTimezone(new Date(), timezone.value)
  const list = await standupRepo.listActive()
  const entry = list.find((item) => item.entry_date === todayStr) ?? list[0] ?? null

  if (!entry) {
    toast.info('No standup saved yet — opening New Standup.')
    await router.push({ path: '/standups', query: { action: 'new' } })
    return
  }

  const fmt = preferredStandupFormat.value
  await navigator.clipboard.writeText(formatStandupForChat(entry, fmt))
  const label = getStandupFormatLabel(fmt)
  toast.success(
    entry.entry_date === todayStr
      ? `Copied today's standup for ${label}.`
      : `Copied ${formatStandupShortDate(entry.entry_date)} standup for ${label}.`,
    { id: 'palette-standup-copy' },
  )
}

const todayDateStr = computed<string>(() => getWorkDateInTimezone(new Date(), timezone.value))

const copyStandupLabel = computed<string>(() => {
  if (!latestStandup.value || latestStandup.value.entry_date === todayDateStr.value) {
    return "Copy Today's Standup"
  }
  return 'Copy Latest Standup'
})

const copyStandupHint = computed<string>(() => {
  const appLabel = getStandupFormatLabel(preferredStandupFormat.value)
  if (latestStandup.value && latestStandup.value.entry_date !== todayDateStr.value) {
    return `${formatStandupShortDate(latestStandup.value.entry_date, false)} · ${appLabel}`
  }
  return `Ready for ${appLabel}`
})

async function runQuickBackupDownload(): Promise<void> {
  const accountHint = authStore.user
    ? { name: authStore.user.name, email: authStore.user.email }
    : null
  const snapshot = await buildLocalBackupSnapshot(accountHint)
  const todayStr = getWorkDateInTimezone(new Date(), timezone.value)
  downloadBackupFile(snapshot.backup, todayStr)
  toast.success('Backup downloaded to your device.', { id: 'palette-backup' })
}

const quickActionCommands = computed<CommandItem[]>(() => {
  const actions: CommandItem[] = [
    {
      id: 'action-clock',
      group: 'Quick Actions',
      label: timerStore.isClockedIn
        ? timerStore.isOnBreak
          ? `On Break · ${timerStore.formattedCurrentBreak}`
          : `Active Shift · ${timerStore.formattedElapsed}`
        : 'Clock In Now',
      hint: timerStore.isClockedIn ? 'Open Daily Time Record' : 'Start shift timer',
      keywords: 'clock in clock out timer shift dtr start work',
      icon: 'clock-action',
      action: () => void runQuickClockAction(),
    },
  ]

  if (timerStore.isClockedIn) {
    actions.push({
      id: 'action-break-toggle',
      group: 'Quick Actions',
      label: timerStore.isOnBreak ? 'Resume Work' : 'Take Break',
      hint: timerStore.isOnBreak ? 'End break & resume timer' : 'Pause work timer for break',
      keywords: 'break pause lunch resume shift rest',
      icon: 'break-action',
      action: runQuickBreakToggle,
    })
  }

  actions.push(
    {
      id: 'action-new-task',
      group: 'Quick Actions',
      label: 'New Task',
      hint: 'Add a task to your board',
      keywords: 'create task ticket todo kanban',
      icon: 'new-task',
      action: () => void router.push({ path: '/tasks', query: { action: 'new' } }),
    },
    {
      id: 'action-new-standup',
      group: 'Quick Actions',
      label: 'New Standup',
      hint: "Log today's check-in",
      keywords: 'create standup daily update yesterday today',
      icon: 'new-standup',
      action: () => void router.push({ path: '/standups', query: { action: 'new' } }),
    },
    {
      id: 'action-copy-standup',
      group: 'Quick Actions',
      label: copyStandupLabel.value,
      hint: copyStandupHint.value,
      keywords: 'copy share standup slack discord teams chat clipboard',
      icon: 'copy-standup',
      action: () => void runCopyTodayStandup(),
    },
    {
      id: 'action-new-note',
      group: 'Quick Actions',
      label: 'New Note',
      hint: 'Write a note or pick a template',
      keywords: 'create note bug fix meeting pr template markdown',
      icon: 'new-note',
      action: () => void router.push({ path: '/notes', query: { action: 'new' } }),
    },
    {
      id: 'action-theme',
      group: 'Quick Actions',
      label: 'Toggle Theme',
      hint: `Currently ${themeLabel.value}`,
      keywords: 'dark light system mode appearance color',
      icon: 'theme',
      action: cycleThemeWithToast,
    },
    {
      id: 'action-backup',
      group: 'Quick Actions',
      label: 'Download Backup',
      hint: 'Save a copy to your device',
      keywords: 'export backup json restore save data',
      icon: 'backup',
      action: () => void runQuickBackupDownload(),
    },
    {
      id: 'action-sync',
      group: 'Quick Actions',
      label: 'Sync Data Now',
      hint: 'Update across all devices',
      keywords: 'refresh upload pull push sync',
      icon: 'sync',
      action: () => void syncStore.syncNow(),
    },
  )

  return actions
})

const navigationCommands: CommandItem[] = [
  {
    id: 'nav-overview',
    group: 'Navigate',
    label: 'Go to Overview',
    hint: 'Hours, chart & heatmap',
    icon: 'overview',
    action: () => void router.push('/'),
  },
  {
    id: 'nav-dtr',
    group: 'Navigate',
    label: 'Go to Daily Time Record',
    hint: 'Shifts & DTR PDF',
    icon: 'dtr',
    action: () => void router.push('/dtr'),
  },
  {
    id: 'nav-tasks',
    group: 'Navigate',
    label: 'Go to Tasks',
    hint: 'To Do / In Progress / Done',
    icon: 'tasks',
    action: () => void router.push('/tasks'),
  },
  {
    id: 'nav-standups',
    group: 'Navigate',
    label: 'Go to Daily Standups',
    hint: 'Daily progress updates',
    icon: 'standups',
    action: () => void router.push('/standups'),
  },
  {
    id: 'nav-notes',
    group: 'Navigate',
    label: 'Go to Notes',
    hint: 'Saved notes & templates',
    icon: 'notes',
    action: () => void router.push('/notes'),
  },
  {
    id: 'nav-reports',
    group: 'Navigate',
    label: 'Go to Weekly Report',
    hint: 'Weekly accomplishment PDF',
    icon: 'reports',
    action: () => void router.push('/reports'),
  },
  {
    id: 'nav-summary',
    group: 'Navigate',
    label: 'Go to Internship Summary',
    hint: 'Resume bullets & final PDF',
    icon: 'summary',
    action: () => void router.push('/summary'),
  },
  {
    id: 'nav-settings',
    group: 'Navigate',
    label: 'Go to Internship Settings',
    hint: 'Hours, timezone & backup',
    icon: 'settings',
    action: () => void router.push('/settings'),
  },
]

const filtered = computed<CommandItem[]>(() => {
  const q = query.value.trim().toLowerCase()

  const matchCommand = (item: CommandItem): boolean => {
    if (!q) return true
    return (
      item.label.toLowerCase().includes(q) ||
      item.hint.toLowerCase().includes(q) ||
      (item.keywords?.toLowerCase().includes(q) ?? false)
    )
  }

  const actions = quickActionCommands.value.filter(matchCommand)
  const nav = navigationCommands.filter(matchCommand)

  const matchingNotes: CommandItem[] = q
    ? notes.value
        .filter(
          (note) =>
            note.title.toLowerCase().includes(q) ||
            note.content_markdown.toLowerCase().includes(q),
        )
        .slice(0, 5)
        .map((note) => ({
          id: `note-${note.id}`,
          group: 'Saved Notes',
          label: note.title,
          hint: note.category.toUpperCase(),
          icon: 'note-item',
          action: () => void router.push({ path: '/notes', query: { note: note.id } }),
        }))
    : []

  const matchingTasks: CommandItem[] = q
    ? tasks.value
        .filter(
          (task) =>
            task.title.toLowerCase().includes(q) ||
            task.description.toLowerCase().includes(q),
        )
        .slice(0, 5)
        .map((task) => ({
          id: `task-${task.id}`,
          group: 'Tasks',
          label: task.title,
          hint: task.status === 'in_progress' ? 'In Progress' : task.status === 'done' ? 'Done' : 'To Do',
          icon: 'task-item',
          action: () => void router.push('/tasks'),
        }))
    : []

  return [...actions, ...nav, ...matchingNotes, ...matchingTasks]
})

const groupedResults = computed<
  Array<{ group: CommandGroupName; items: Array<{ item: CommandItem; flatIndex: number }> }>
>(() => {
  const groups: Array<{
    group: CommandGroupName
    items: Array<{ item: CommandItem; flatIndex: number }>
  }> = []

  filtered.value.forEach((item, flatIndex) => {
    let bucket = groups.find((g) => g.group === item.group)
    if (!bucket) {
      bucket = { group: item.group, items: [] }
      groups.push(bucket)
    }
    bucket.items.push({ item, flatIndex })
  })

  return groups
})

function scrollActiveCommandIntoView(): void {
  void nextTick(() => {
    const activeEl = listContainerRef.value?.querySelector<HTMLElement>(
      `[data-cmd-index="${activeIndex.value}"]`,
    )
    activeEl?.scrollIntoView({ block: 'nearest' })
  })
}

function execute(item: CommandItem): void {
  item.action()
  query.value = ''
  emit('close')
}

function onInputKeydown(event: KeyboardEvent): void {
  if (filtered.value.length === 0) return

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % filtered.value.length
    scrollActiveCommandIntoView()
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + filtered.value.length) % filtered.value.length
    scrollActiveCommandIntoView()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const selected = filtered.value[activeIndex.value]
    if (selected) execute(selected)
  }
}

watch(query, () => {
  activeIndex.value = 0
  scrollActiveCommandIntoView()
})

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      query.value = ''
      activeIndex.value = 0
      const [loadedNotes, loadedTasks, loadedStandups] = await Promise.all([
        devNoteRepo.listActive(),
        taskRepo.listActive(),
        standupRepo.listActive(),
      ])
      notes.value = loadedNotes
      tasks.value = loadedTasks
      latestStandup.value =
        loadedStandups.find((s) => s.entry_date === todayDateStr.value) ??
        loadedStandups[0] ??
        null
      await nextTick()
      inputRef.value?.focus()
    }
  },
)
</script>

<template>
  <Dialog :open="open" @update:open="(val) => { if (!val) emit('close') }">
    <DialogContent
      :show-close-button="false"
      aria-label="Quick command palette"
      class="top-[15%] translate-y-0 gap-0 overflow-hidden border-border bg-card p-0 text-foreground shadow-2xl sm:max-w-lg"
    >
      <DialogHeader class="sr-only">
        <DialogTitle>Quick command palette</DialogTitle>
        <DialogDescription>Run quick actions or search pages, notes, and tasks.</DialogDescription>
      </DialogHeader>

      <div class="flex items-center gap-2.5 border-b border-border px-4 py-3">
        <Search class="h-4 w-4 text-muted-foreground" />
        <input
          ref="inputRef"
          v-model="query"
          type="text"
          placeholder="Run an action or search pages, notes, tasks..."
          class="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          @keydown="onInputKeydown"
        />
        <button
          type="button"
          aria-label="Close palette"
          class="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
          @click="emit('close')"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <ScrollArea class="[&_[data-slot=scroll-area-viewport]]:max-h-[360px]">
        <div v-if="groupedResults.length > 0" ref="listContainerRef" class="p-2 space-y-2">
          <div v-for="section in groupedResults" :key="section.group" class="space-y-0.5">
            <p class="px-3 pt-1.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {{ section.group }}
            </p>
            <ul class="space-y-0.5">
              <li v-for="{ item, flatIndex } in section.items" :key="item.id">
                <button
                  type="button"
                  :data-cmd-index="flatIndex"
                  class="relative flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer"
                  :class="flatIndex === activeIndex ? 'text-foreground' : 'text-foreground/90'"
                  @mouseenter="activeIndex = flatIndex"
                  @click="execute(item)"
                >
                  <motion.span
                    v-if="flatIndex === activeIndex"
                    layout-id="keiro-cmd-active-row"
                    :transition="{ type: 'spring', stiffness: 520, damping: 38 }"
                    class="pointer-events-none absolute inset-0 rounded-lg bg-accent"
                  />

                  <span class="relative z-10 flex items-center gap-3 min-w-0">
                    <template v-if="item.icon === 'clock-action'">
                      <span
                        v-if="timerStore.isClockedIn"
                        class="flex h-4 w-4 shrink-0 items-center justify-center"
                      >
                        <span
                          class="size-2 rounded-full animate-pulse"
                          :class="timerStore.isOnBreak ? 'bg-status-pending' : 'bg-status-synced'"
                        />
                      </span>
                      <Play v-else class="h-4 w-4 shrink-0 text-muted-foreground" />
                    </template>
                    <template v-else-if="item.icon === 'break-action'">
                      <Play v-if="timerStore.isOnBreak" class="h-4 w-4 shrink-0 text-muted-foreground" />
                      <Coffee v-else class="h-4 w-4 shrink-0 text-muted-foreground" />
                    </template>
                    <PlusSquare v-else-if="item.icon === 'new-task'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <MessageSquarePlus v-else-if="item.icon === 'new-standup'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <MessageSquareShare v-else-if="item.icon === 'copy-standup'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <FilePlus2 v-else-if="item.icon === 'new-note'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <template v-else-if="item.icon === 'theme'">
                      <Sun v-if="themeStore.preference === 'light'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                      <Moon v-else-if="themeStore.preference === 'dark'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                      <Monitor v-else class="h-4 w-4 shrink-0 text-muted-foreground" />
                    </template>
                    <Download v-else-if="item.icon === 'backup'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <RefreshCw v-else-if="item.icon === 'sync'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <LayoutGrid v-else-if="item.icon === 'overview'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <Clock v-else-if="item.icon === 'dtr'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <ListTodo v-else-if="item.icon === 'tasks' || item.icon === 'task-item'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <CheckSquare v-else-if="item.icon === 'standups'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <Code2 v-else-if="item.icon === 'notes'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <FileText v-else-if="item.icon === 'reports' || item.icon === 'note-item'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <Award v-else-if="item.icon === 'summary'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <Settings v-else class="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span class="truncate font-medium text-foreground">{{ item.label }}</span>
                  </span>

                  <span class="relative z-10 flex shrink-0 items-center gap-2">
                    <span class="font-mono text-[11px] text-muted-foreground">{{ item.hint }}</span>
                    <kbd
                      v-if="flatIndex === activeIndex"
                      class="hidden sm:inline-flex h-5 items-center rounded border border-border bg-background px-1 text-muted-foreground"
                    >
                      <CornerDownLeft class="h-3 w-3" />
                    </kbd>
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div v-else class="px-3 py-8 text-center text-xs text-muted-foreground">
          No matching actions, pages, notes, or tasks.
        </div>
      </ScrollArea>

      <div
        class="flex items-center justify-between border-t border-border bg-background/50 px-4 py-2 font-mono text-[11px] text-muted-foreground"
      >
        <span>↑↓ navigate · ↵ run · esc close</span>
        <span>
          {{ notes.length }} {{ notes.length === 1 ? 'note' : 'notes' }} ·
          {{ tasks.length }} {{ tasks.length === 1 ? 'task' : 'tasks' }}
        </span>
      </div>
    </DialogContent>
  </Dialog>
</template>
