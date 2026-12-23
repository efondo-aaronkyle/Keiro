<script setup lang="ts">
import { CheckSquare, Clock, Code2, LayoutGrid, RefreshCw, Search, Settings, X } from 'lucide-vue-next'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useSyncStore } from '@/stores/sync'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const router = useRouter()
const syncStore = useSyncStore()
const query = ref<string>('')
const inputRef = ref<HTMLInputElement | null>(null)

interface CommandItem {
  id: string
  label: string
  hint: string
  icon: 'overview' | 'dtr' | 'standups' | 'notes' | 'settings' | 'sync'
  action: () => void
}

const commands: CommandItem[] = [
  { id: 'overview', label: 'Go to Overview', hint: 'Dashboard & OJT summary', icon: 'overview', action: () => void router.push('/') },
  { id: 'dtr', label: 'Go to OJT & DTR Tracker', hint: 'Clock in/out & PDF reports', icon: 'dtr', action: () => void router.push('/dtr') },
  { id: 'standups', label: 'Go to Daily Standups', hint: 'Yesterday / Today / Blockers', icon: 'standups', action: () => void router.push('/standups') },
  { id: 'notes', label: 'Go to Bug & TIL Journal', hint: 'Offline Markdown notes', icon: 'notes', action: () => void router.push('/notes') },
  { id: 'settings', label: 'Go to Internship Settings', hint: 'Target hours & timezone', icon: 'settings', action: () => void router.push('/settings') },
  { id: 'sync', label: 'Sync Offline Outbox Now', hint: 'Push & pull with Laravel', icon: 'sync', action: () => void syncStore.syncNow() },
]

const filtered = computed<CommandItem[]>(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return commands
  return commands.filter(
    (item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q),
  )
})

function execute(item: CommandItem): void {
  item.action()
  query.value = ''
  emit('close')
}

function handleKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (props.open) {
      emit('close')
    }
  } else if (event.key === 'Escape' && props.open) {
    emit('close')
  }
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      query.value = ''
      await nextTick()
      inputRef.value?.focus()
    }
  },
)

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      class="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-24 backdrop-blur-xs"
      @click.self="emit('close')"
    >
      <div class="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
        <div class="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search class="h-4 w-4 text-muted-foreground" />
          <input
            ref="inputRef"
            v-model="query"
            type="text"
            placeholder="Jump to view or run action..."
            class="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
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

        <ul class="max-h-72 overflow-y-auto p-2 space-y-0.5">
          <li v-for="item in filtered" :key="item.id">
            <button
              type="button"
              class="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent cursor-pointer"
              @click="execute(item)"
            >
              <span class="flex items-center gap-3">
                <LayoutGrid v-if="item.icon === 'overview'" class="h-4 w-4 text-muted-foreground" />
                <Clock v-else-if="item.icon === 'dtr'" class="h-4 w-4 text-muted-foreground" />
                <CheckSquare v-else-if="item.icon === 'standups'" class="h-4 w-4 text-muted-foreground" />
                <Code2 v-else-if="item.icon === 'notes'" class="h-4 w-4 text-muted-foreground" />
                <Settings v-else-if="item.icon === 'settings'" class="h-4 w-4 text-muted-foreground" />
                <RefreshCw v-else class="h-4 w-4 text-muted-foreground" />
                <span class="font-medium text-foreground">{{ item.label }}</span>
              </span>
              <span class="text-xs text-muted-foreground">{{ item.hint }}</span>
            </button>
          </li>
          <li v-if="filtered.length === 0" class="px-3 py-6 text-center text-xs text-muted-foreground">
            No matching commands.
          </li>
        </ul>
      </div>
    </div>
  </Teleport>
</template>
