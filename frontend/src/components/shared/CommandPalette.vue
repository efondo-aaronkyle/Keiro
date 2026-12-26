<script setup lang="ts">
import {
  Award,
  CheckSquare,
  Clock,
  Code2,
  FileText,
  LayoutGrid,
  ListTodo,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-vue-next'
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { LocalDevNote } from '@/db/keiro-db'
import { devNoteRepo } from '@/db/repositories'
import { useSyncStore } from '@/stores/sync'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const router = useRouter()
const syncStore = useSyncStore()
const query = ref<string>('')
const activeIndex = ref<number>(0)
const inputRef = ref<HTMLInputElement | null>(null)
const notes = ref<LocalDevNote[]>([])

interface CommandItem {
  id: string
  group: 'Navigation & Actions' | 'Saved Notes'
  label: string
  hint: string
  icon: 'overview' | 'dtr' | 'tasks' | 'standups' | 'notes' | 'reports' | 'summary' | 'settings' | 'sync' | 'note-item'
  action: () => void
}

const staticCommands: CommandItem[] = [
  {
    id: 'overview',
    group: 'Navigation & Actions',
    label: 'Go to Overview',
    hint: 'Hours summary & weekly chart',
    icon: 'overview',
    action: () => void router.push('/'),
  },
  {
    id: 'dtr',
    group: 'Navigation & Actions',
    label: 'Go to Daily Time Record',
    hint: 'Clock in/out & PDF reports',
    icon: 'dtr',
    action: () => void router.push('/dtr'),
  },
  {
    id: 'tasks',
    group: 'Navigation & Actions',
    label: 'Go to Tasks',
    hint: 'To Do / In Progress / Done',
    icon: 'tasks',
    action: () => void router.push('/tasks'),
  },
  {
    id: 'standups',
    group: 'Navigation & Actions',
    label: 'Go to Daily Standups',
    hint: 'Yesterday / Today / Blockers',
    icon: 'standups',
    action: () => void router.push('/standups'),
  },
  {
    id: 'notes',
    group: 'Navigation & Actions',
    label: 'Go to Notes',
    hint: 'Saved notes & code snippets',
    icon: 'notes',
    action: () => void router.push('/notes'),
  },
  {
    id: 'reports',
    group: 'Navigation & Actions',
    label: 'Go to Weekly Report',
    hint: 'Accomplishment PDF builder',
    icon: 'reports',
    action: () => void router.push('/reports'),
  },
  {
    id: 'summary',
    group: 'Navigation & Actions',
    label: 'Go to Internship Summary',
    hint: 'Resume bullets & final PDF',
    icon: 'summary',
    action: () => void router.push('/summary'),
  },
  {
    id: 'settings',
    group: 'Navigation & Actions',
    label: 'Go to Internship Settings',
    hint: 'Target hours & timezone',
    icon: 'settings',
    action: () => void router.push('/settings'),
  },
  {
    id: 'sync',
    group: 'Navigation & Actions',
    label: 'Sync Data Now',
    hint: 'Update across all devices',
    icon: 'sync',
    action: () => void syncStore.syncNow(),
  },
]

const filtered = computed<CommandItem[]>(() => {
  const q = query.value.trim().toLowerCase()

  const matchingStatic = q
    ? staticCommands.filter(
        (item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q),
      )
    : staticCommands

  const matchingNotes: CommandItem[] = notes.value
    .filter((note) => {
      if (!q) return false
      return (
        note.title.toLowerCase().includes(q) || note.content_markdown.toLowerCase().includes(q)
      )
    })
    .slice(0, 6)
    .map((note) => ({
      id: `note-${note.id}`,
      group: 'Saved Notes',
      label: note.title,
      hint: note.category.toUpperCase(),
      icon: 'note-item',
      action: () => void router.push({ path: '/notes', query: { note: note.id } }),
    }))

  return [...matchingStatic, ...matchingNotes]
})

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
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + filtered.value.length) % filtered.value.length
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const selected = filtered.value[activeIndex.value]
    if (selected) execute(selected)
  }
}

watch(query, () => {
  activeIndex.value = 0
})

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      query.value = ''
      activeIndex.value = 0
      notes.value = await devNoteRepo.listActive()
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
      class="top-[18%] translate-y-0 gap-0 overflow-hidden border-border bg-card p-0 text-foreground shadow-2xl sm:max-w-lg"
    >
      <DialogHeader class="sr-only">
        <DialogTitle>Quick command palette</DialogTitle>
        <DialogDescription>Search pages, actions, or saved notes.</DialogDescription>
      </DialogHeader>

      <div class="flex items-center gap-2.5 border-b border-border px-4 py-3">
        <Search class="h-4 w-4 text-muted-foreground" />
        <input
          ref="inputRef"
          v-model="query"
          type="text"
          placeholder="Search pages, actions, or saved notes..."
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

      <ScrollArea class="[&_[data-slot=scroll-area-viewport]]:max-h-80">
        <ul v-auto-animate class="p-2 space-y-0.5">
          <li v-for="(item, idx) in filtered" :key="item.id">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors cursor-pointer"
              :class="idx === activeIndex ? 'bg-accent text-foreground' : 'hover:bg-accent/60'"
              @mouseenter="activeIndex = idx"
              @click="execute(item)"
            >
              <span class="flex items-center gap-3 min-w-0">
                <LayoutGrid v-if="item.icon === 'overview'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <Clock v-else-if="item.icon === 'dtr'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <ListTodo v-else-if="item.icon === 'tasks'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <CheckSquare v-else-if="item.icon === 'standups'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <Code2 v-else-if="item.icon === 'notes'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <FileText v-else-if="item.icon === 'reports'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <Award v-else-if="item.icon === 'summary'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <Settings v-else-if="item.icon === 'settings'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <FileText v-else-if="item.icon === 'note-item'" class="h-4 w-4 shrink-0 text-muted-foreground" />
                <RefreshCw v-else class="h-4 w-4 shrink-0 text-muted-foreground" />
                <span class="truncate font-medium text-foreground">{{ item.label }}</span>
              </span>
              <span class="shrink-0 font-mono text-[11px] text-muted-foreground">{{ item.hint }}</span>
            </button>
          </li>
          <li v-if="filtered.length === 0" class="px-3 py-6 text-center text-xs text-muted-foreground">
            No matching commands or notes.
          </li>
        </ul>
      </ScrollArea>

      <div
        class="flex items-center justify-between border-t border-border bg-background/50 px-4 py-2 font-mono text-[11px] text-muted-foreground"
      >
        <span>↑↓ navigate · ↵ select · esc close</span>
        <span>{{ notes.length === 1 ? '1 saved note' : `${notes.length} saved notes` }}</span>
      </div>
    </DialogContent>
  </Dialog>
</template>
