<script setup lang="ts">
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  GripVertical,
  ListTodo,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import CountUp from '@/components/motion/CountUp.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import DatePicker from '@/components/shared/DatePicker.vue'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { LocalTask } from '@/db/keiro-db'
import { taskRepo } from '@/db/repositories'
import {
  computeTaskBoardSummary,
  isTaskDueSoon,
  isTaskOverdue,
  sortTasksForColumn,
} from '@/lib/tasks'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
const tasks = ref<LocalTask[]>([])
const searchQuery = ref<string>('')
const priorityFilter = ref<'all' | LocalTask['priority']>('all')
const mobileActiveColumn = ref<LocalTask['status']>('todo')

// Drag-and-drop + smooth delete exit states
const draggingTaskId = ref<string | null>(null)
const dragOverColumn = ref<LocalTask['status'] | null>(null)
const exitingTaskId = ref<string | null>(null)

// Create / Edit Task dialog state
const formDialogOpen = ref<boolean>(false)
const editingId = ref<string | null>(null)
const formTitle = ref<string>('')
const formDescription = ref<string>('')
const formStatus = ref<LocalTask['status']>('todo')
const formPriority = ref<LocalTask['priority']>('medium')
const formDueDate = ref<string>('')

// Delete confirmation dialog state
const deleteDialogOpen = ref<boolean>(false)
const deleteTarget = ref<LocalTask | null>(null)

const timezone = computed<string>(
  () => authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)
const todayIso = computed<string>(() => getWorkDateInTimezone(new Date(), timezone.value))

const priorityTabs: Array<{ value: 'all' | LocalTask['priority']; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

const columns: Array<{
  status: LocalTask['status']
  title: string
  dotClass: string
  emptyTitle: string
  emptyHint: string
}> = [
  {
    status: 'todo',
    title: 'To Do',
    dotClass: 'bg-muted-foreground/60',
    emptyTitle: 'No upcoming tasks yet',
    emptyHint: 'Add something you plan to work on.',
  },
  {
    status: 'in_progress',
    title: 'In Progress',
    dotClass: 'bg-status-pending',
    emptyTitle: 'Nothing in progress',
    emptyHint: 'Click Start on a task, or drag one here.',
  },
  {
    status: 'done',
    title: 'Done',
    dotClass: 'bg-status-synced',
    emptyTitle: 'No completed tasks yet',
    emptyHint: 'Finished tasks can auto-fill your Daily Standup.',
  },
]

const isEditing = computed<boolean>(() => editingId.value !== null)
const hasActiveFilters = computed<boolean>(
  () => searchQuery.value.trim().length > 0 || priorityFilter.value !== 'all',
)

const summary = computed(() => computeTaskBoardSummary(tasks.value, todayIso.value))
const attentionCount = computed<number>(
  () => summary.value.overdueCount + summary.value.dueSoonCount,
)

const attentionSubtitle = computed<string>(() => {
  if (summary.value.overdueCount > 0 && summary.value.dueSoonCount > 0) {
    return `${summary.value.overdueCount} overdue · ${summary.value.dueSoonCount} due soon`
  }
  if (summary.value.overdueCount > 0) {
    return `${summary.value.overdueCount} past due date`
  }
  if (summary.value.dueSoonCount > 0) {
    return 'Due within the next 3 days'
  }
  return 'All tasks on track'
})

const filteredTasks = computed<LocalTask[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return tasks.value.filter((task) => {
    if (priorityFilter.value !== 'all' && task.priority !== priorityFilter.value) {
      return false
    }
    if (!q) return true
    return (
      task.title.toLowerCase().includes(q) ||
      task.description.toLowerCase().includes(q)
    )
  })
})

const deleteDescription = computed<string>(() => {
  if (!deleteTarget.value) {
    return "This task will be permanently removed. This can't be undone."
  }
  return `Remove "${deleteTarget.value.title}" from your task board. This can't be undone.`
})

function tasksForColumn(status: LocalTask['status']): LocalTask[] {
  return sortTasksForColumn(filteredTasks.value.filter((t) => t.status === status))
}

function formatDueDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function priorityLabel(priority: LocalTask['priority']): string {
  if (priority === 'high') return 'High'
  if (priority === 'low') return 'Low'
  return 'Medium'
}

function priorityBadgeVariant(priority: LocalTask['priority']): 'default' | 'secondary' | 'outline' {
  if (priority === 'high') return 'default'
  if (priority === 'medium') return 'secondary'
  return 'outline'
}

function openNewDialog(defaultStatus: LocalTask['status'] = 'todo'): void {
  editingId.value = null
  formTitle.value = ''
  formDescription.value = ''
  formStatus.value = defaultStatus
  formPriority.value = 'medium'
  formDueDate.value = ''
  formDialogOpen.value = true
}

function openEditDialog(task: LocalTask): void {
  editingId.value = task.id
  formTitle.value = task.title
  formDescription.value = task.description
  formStatus.value = task.status
  formPriority.value = task.priority
  formDueDate.value = task.due_date ?? ''
  formDialogOpen.value = true
}

function requestDelete(task: LocalTask): void {
  deleteTarget.value = task
  deleteDialogOpen.value = true
}

async function loadTasks(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  tasks.value = await taskRepo.listActive()
  loading.value = false
}

async function handleSaveForm(): Promise<void> {
  if (!formTitle.value.trim()) {
    toast.error('Please enter a task title.')
    return
  }

  const existing = editingId.value
    ? tasks.value.find((t) => t.id === editingId.value) ?? null
    : null

  await taskRepo.upsert({
    id: existing?.id ?? crypto.randomUUID(),
    title: formTitle.value.trim(),
    description: formDescription.value.trim(),
    status: formStatus.value,
    priority: formPriority.value,
    due_date: formDueDate.value || null,
    completed_at:
      formStatus.value === 'done'
        ? (existing?.completed_at ?? new Date().toISOString())
        : null,
    client_updated_at: new Date().toISOString(),
    deleted_at: null,
  })

  mobileActiveColumn.value = formStatus.value
  formDialogOpen.value = false
  toast.success(existing ? 'Task updated.' : 'Task added.')
  await loadTasks()
  void syncStore.syncNow()
}

async function handleMoveStatus(task: LocalTask, nextStatus: LocalTask['status']): Promise<void> {
  if (task.status === nextStatus) return
  await taskRepo.updateStatus(task.id, nextStatus)
  const labels: Record<LocalTask['status'], string> = {
    todo: 'Moved to To Do.',
    in_progress: 'Moved to In Progress.',
    done: 'Marked as Done.',
  }
  toast.success(labels[nextStatus], { id: 'task-status-move' })
  await loadTasks()
  void syncStore.syncNow()
}

function handleDragStart(event: DragEvent, task: LocalTask): void {
  draggingTaskId.value = task.id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', task.id)
  }
}

function handleDragEnd(): void {
  draggingTaskId.value = null
  dragOverColumn.value = null
}

function handleColumnDragOver(event: DragEvent, status: LocalTask['status']): void {
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
  dragOverColumn.value = status
}

function handleColumnDragLeave(status: LocalTask['status']): void {
  if (dragOverColumn.value === status) {
    dragOverColumn.value = null
  }
}

async function handleColumnDrop(event: DragEvent, nextStatus: LocalTask['status']): Promise<void> {
  event.preventDefault()
  const taskId = draggingTaskId.value ?? event.dataTransfer?.getData('text/plain') ?? null
  draggingTaskId.value = null
  dragOverColumn.value = null

  if (!taskId) return
  const task = tasks.value.find((t) => t.id === taskId)
  if (!task || task.status === nextStatus) return
  await handleMoveStatus(task, nextStatus)
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value
  if (!target) return
  deleteDialogOpen.value = false
  await new Promise((resolve) => setTimeout(resolve, 130))

  // Smooth fade & slight collapse before removing from IndexedDB
  exitingTaskId.value = target.id
  await new Promise((resolve) => setTimeout(resolve, 190))

  await taskRepo.softDelete(target.id)
  exitingTaskId.value = null
  toast.success('Task deleted.', { id: 'task-delete' })
  await loadTasks()
  void syncStore.syncNow()
}

function handleRouteActionQuery(): void {
  if (route.query.action === 'new') {
    openNewDialog('todo')
    void router.replace({ path: '/tasks', query: {} })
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
  void loadTasks(true)
  handleRouteActionQuery()
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Tasks"
      subtitle="Organize what you need to do, what you're working on, and what you've finished."
    >
      <template #actions>
        <Button
          type="button"
          size="sm"
          class="cursor-pointer active:scale-[0.98]"
          @click="openNewDialog('todo')"
        >
          <Plus class="h-3.5 w-3.5" />
          New Task
        </Button>
      </template>
    </PageHeader>

    <!-- Progress Summary & Filter Strip Skeleton -->
    <section
      v-if="loading"
      class="rounded-xl border border-border bg-card p-5 space-y-4"
      aria-label="Loading tasks summary"
    >
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div v-for="idx in 3" :key="idx" class="space-y-2">
          <Skeleton class="h-3 w-24" />
          <Skeleton class="h-6 w-20" />
          <Skeleton class="h-2.5 w-32" />
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
        <Skeleton class="h-8 w-56 rounded-md" />
        <Skeleton class="h-8 w-52 rounded-md" />
      </div>
    </section>

    <!-- Progress Summary & Filter Strip -->
    <SpotlightCard v-else class="bg-gradient-to-t from-card via-card to-card/60">
      <div class="p-5 space-y-4">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:divide-x sm:divide-border/70">
          <!-- Completion Progress -->
          <div class="space-y-1.5 sm:pr-5">
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs text-muted-foreground">Completed</p>
              <span class="font-mono text-xs text-muted-foreground tabular-nums">
                {{ summary.done }} of {{ summary.total }}
              </span>
            </div>
            <div class="flex items-baseline gap-2">
              <p class="font-mono text-lg font-semibold text-foreground tabular-nums">
                <CountUp :to="summary.completionPercent" :formatter="(value) => `${value}%`" />
              </p>
              <span class="text-xs text-muted-foreground">done</span>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                class="h-full rounded-full bg-foreground transition-[width] duration-300 ease-out"
                :style="{ width: `${summary.completionPercent}%` }"
              />
            </div>
          </div>

          <!-- In Progress -->
          <div class="space-y-1 sm:px-5">
            <p class="text-xs text-muted-foreground">In Progress</p>
            <p class="font-mono text-lg font-semibold text-foreground tabular-nums">
              <CountUp :to="summary.inProgress" />
            </p>
            <p class="text-xs text-muted-foreground">
              {{ summary.inProgress === 1 ? '1 active task right now' : 'Tasks currently being worked on' }}
            </p>
          </div>

          <!-- Due Soon / Overdue -->
          <div class="space-y-1 sm:pl-5">
            <p class="text-xs text-muted-foreground">Needs Attention</p>
            <p
              class="font-mono text-lg font-semibold tabular-nums"
              :class="summary.overdueCount > 0 ? 'text-destructive' : 'text-foreground'"
            >
              <CountUp :to="attentionCount" />
            </p>
            <p
              class="text-xs"
              :class="summary.overdueCount > 0 ? 'text-destructive' : 'text-muted-foreground'"
            >
              {{ attentionSubtitle }}
            </p>
          </div>
        </div>

        <!-- Search + Priority Filter Toolbar -->
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
          <div class="relative flex-1 min-w-[200px] max-w-sm">
            <Search class="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              v-model="searchQuery"
              type="text"
              placeholder="Search tasks by title or notes..."
              class="h-8 bg-background pl-8 pr-8 text-xs"
            />
            <button
              v-if="searchQuery"
              type="button"
              aria-label="Clear search"
              class="absolute right-2 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground cursor-pointer"
              @click="searchQuery = ''"
            >
              <X class="h-3 w-3" />
            </button>
          </div>

          <div class="flex items-center gap-2">
            <span class="hidden text-xs text-muted-foreground sm:inline">Priority:</span>
            <div class="inline-flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5">
              <button
                v-for="tab in priorityTabs"
                :key="tab.value"
                type="button"
                class="relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
                :class="
                  priorityFilter === tab.value
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                "
                @click="priorityFilter = tab.value"
              >
                <motion.span
                  v-if="priorityFilter === tab.value"
                  layout-id="keiro-task-priority-pill"
                  :transition="{ type: 'spring', stiffness: 450, damping: 34 }"
                  class="absolute inset-0 rounded-md bg-accent"
                />
                <span class="relative z-10">{{ tab.label }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </SpotlightCard>

    <!-- Mobile Column Switcher (< lg) -->
    <div
      v-if="!loading"
      class="flex lg:hidden items-center gap-1 rounded-lg border border-border bg-card p-1"
      role="tablist"
      aria-label="Task status columns"
    >
      <button
        v-for="col in columns"
        :key="col.status"
        type="button"
        role="tab"
        :aria-selected="mobileActiveColumn === col.status"
        class="relative flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
        :class="
          mobileActiveColumn === col.status
            ? 'text-foreground'
            : 'text-muted-foreground hover:text-foreground'
        "
        @click="mobileActiveColumn = col.status"
      >
        <motion.span
          v-if="mobileActiveColumn === col.status"
          layout-id="keiro-task-mobile-col-pill"
          :transition="{ type: 'spring', stiffness: 450, damping: 34 }"
          class="absolute inset-0 rounded-md bg-accent"
        />
        <span class="relative z-10 flex items-center gap-1.5">
          <span class="size-1.5 rounded-full" :class="col.dotClass" />
          {{ col.title }}
          <span class="font-mono text-[11px] text-muted-foreground tabular-nums">
            {{ tasksForColumn(col.status).length }}
          </span>
        </span>
      </button>
    </div>

    <!-- 3-Column Kanban Board Skeleton -->
    <div v-if="loading" class="grid grid-cols-1 gap-4 lg:grid-cols-3" aria-label="Loading task columns">
      <div
        v-for="col in 3"
        :key="col"
        class="rounded-xl border border-border bg-card p-4 space-y-3 lg:h-[480px]"
      >
        <div class="flex items-center justify-between border-b border-border pb-2.5">
          <Skeleton class="h-4 w-24" />
          <Skeleton class="h-6 w-6 rounded-md" />
        </div>
        <div v-for="card in 2" :key="card" class="rounded-lg border border-border bg-background/60 p-3.5 space-y-2.5">
          <Skeleton class="h-4 w-3/4" />
          <Skeleton class="h-3 w-full" />
          <div class="flex items-center justify-between pt-1">
            <Skeleton class="h-4 w-14 rounded-md" />
            <Skeleton class="h-6 w-16 rounded-md" />
          </div>
        </div>
      </div>
    </div>

    <!-- 3-Column Aligned Kanban Board (To Do · In Progress · Done) -->
    <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <section
        v-for="col in columns"
        :key="col.status"
        class="flex flex-col rounded-xl border bg-card overflow-hidden transition-[border-color,background-color,box-shadow] duration-150 lg:h-[min(560px,calc(100vh-330px))] lg:min-h-[380px]"
        :class="[
          mobileActiveColumn === col.status ? 'flex' : 'hidden lg:flex',
          dragOverColumn === col.status
            ? 'border-dashed border-foreground/45 bg-accent/15 ring-1 ring-foreground/20'
            : 'border-border',
        ]"
        @dragover="handleColumnDragOver($event, col.status)"
        @dragleave="handleColumnDragLeave(col.status)"
        @drop="handleColumnDrop($event, col.status)"
      >
        <!-- Column Header -->
        <div class="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div class="flex items-center gap-2">
            <span class="size-2 rounded-full" :class="col.dotClass" />
            <h2 class="font-heading text-sm font-semibold">{{ col.title }}</h2>
            <Badge variant="secondary" class="px-1.5 py-0 font-mono text-[11px] tabular-nums">
              {{ tasksForColumn(col.status).length }}
            </Badge>
          </div>

          <Tooltip>
            <TooltipTrigger as-child>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="`Add task to ${col.title}`"
                class="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
                @click="openNewDialog(col.status)"
              >
                <Plus class="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent class="text-xs">Add task to {{ col.title }}</TooltipContent>
          </Tooltip>
        </div>

        <!-- Scrollable Column Body (shadcn-vue ScrollArea) -->
        <ScrollArea class="flex-1 min-h-0">
          <div
            v-auto-animate="{ duration: 220, easing: 'ease-out' }"
            class="p-3 space-y-2.5 min-h-[220px]"
          >
            <article
              v-for="task in tasksForColumn(col.status)"
              :key="task.id"
              draggable="true"
              class="group rounded-lg border border-border bg-background/85 p-3.5 space-y-3 transition-[border-color,opacity,transform,background-color] duration-200 hover:border-border-hover hover:bg-background cursor-pointer"
              :class="[
                draggingTaskId === task.id ? 'opacity-45 scale-[0.98]' : '',
                exitingTaskId === task.id ? 'opacity-0 -translate-x-2 scale-[0.97] pointer-events-none' : '',
              ]"
              @click="openEditDialog(task)"
              @dragstart="handleDragStart($event, task)"
              @dragend="handleDragEnd"
            >
              <!-- Card Top Row: Drag handle + Title/Details + Actions Dropdown -->
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-start gap-2 min-w-0 flex-1">
                  <GripVertical
                    class="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-muted-foreground cursor-grab active:cursor-grabbing"
                    aria-hidden="true"
                  />
                  <div class="min-w-0 flex-1 space-y-1">
                    <h3
                      class="text-sm font-medium leading-snug text-foreground break-words"
                      :class="task.status === 'done' ? 'line-through text-muted-foreground' : ''"
                    >
                      {{ task.title }}
                    </h3>
                    <p
                      v-if="task.description"
                      class="line-clamp-2 text-xs text-muted-foreground leading-relaxed"
                    >
                      {{ task.description }}
                    </p>
                  </div>
                </div>

                <!-- Card Overflow Menu (shadcn-vue DropdownMenu) -->
                <DropdownMenu>
                  <DropdownMenuTrigger as-child>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Task actions"
                      class="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground cursor-pointer"
                      @click.stop
                    >
                      <MoreHorizontal class="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" class="w-44 border-border bg-card text-foreground" @click.stop>
                    <DropdownMenuItem class="text-xs cursor-pointer" @select="openEditDialog(task)">
                      <Pencil class="h-3.5 w-3.5" />
                      Edit task
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel class="text-[11px] font-normal text-muted-foreground">
                      Move to
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      v-if="task.status !== 'todo'"
                      class="text-xs cursor-pointer"
                      @select="handleMoveStatus(task, 'todo')"
                    >
                      <Circle class="h-3.5 w-3.5" />
                      To Do
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      v-if="task.status !== 'in_progress'"
                      class="text-xs cursor-pointer"
                      @select="handleMoveStatus(task, 'in_progress')"
                    >
                      <Clock class="h-3.5 w-3.5" />
                      In Progress
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      v-if="task.status !== 'done'"
                      class="text-xs cursor-pointer"
                      @select="handleMoveStatus(task, 'done')"
                    >
                      <CheckCircle2 class="h-3.5 w-3.5" />
                      Done
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      class="text-xs cursor-pointer"
                      @select="requestDelete(task)"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                      Delete task
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <!-- Card Footer: Priority + Due Date + Clear Primary Action -->
              <div
                class="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5"
                @click.stop
              >
                <div class="flex flex-wrap items-center gap-1.5">
                  <Badge
                    :variant="priorityBadgeVariant(task.priority)"
                    class="gap-1 px-2 py-0.5 font-mono text-[11px] font-medium"
                  >
                    <span
                      v-if="task.priority === 'high'"
                      class="size-1.5 rounded-full bg-background"
                      aria-hidden="true"
                    />
                    {{ priorityLabel(task.priority) }}
                  </Badge>

                  <span
                    v-if="task.due_date"
                    class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] tabular-nums"
                    :class="
                      isTaskOverdue(task, todayIso)
                        ? 'border-destructive/40 bg-destructive/10 text-destructive font-medium'
                        : isTaskDueSoon(task, todayIso)
                          ? 'border-border-hover bg-accent/40 text-foreground'
                          : 'border-transparent text-muted-foreground'
                    "
                  >
                    <Calendar class="h-3 w-3" />
                    {{ formatDueDate(task.due_date) }}
                    <span v-if="isTaskOverdue(task, todayIso)" class="font-sans text-[10px]">
                      · Overdue
                    </span>
                  </span>
                </div>

                <Button
                  v-if="task.status === 'todo'"
                  type="button"
                  variant="outline"
                  size="sm"
                  class="h-7 px-2.5 text-xs cursor-pointer"
                  @click="handleMoveStatus(task, 'in_progress')"
                >
                  Start
                  <ArrowRight class="h-3 w-3" />
                </Button>

                <Button
                  v-else-if="task.status === 'in_progress'"
                  type="button"
                  variant="outline"
                  size="sm"
                  class="h-7 px-2.5 text-xs cursor-pointer"
                  @click="handleMoveStatus(task, 'done')"
                >
                  <Check class="h-3 w-3 text-status-synced" />
                  Done
                </Button>

                <Button
                  v-else
                  type="button"
                  variant="ghost"
                  size="sm"
                  class="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  @click="handleMoveStatus(task, 'in_progress')"
                >
                  <RotateCcw class="h-3 w-3" />
                  Reopen
                </Button>
              </div>
            </article>

            <!-- Actionable Empty State -->
            <div
              v-if="tasksForColumn(col.status).length === 0"
              class="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/80 px-4 py-10 text-center"
            >
              <ListTodo class="mb-2 h-4 w-4 text-muted-foreground/60" />
              <p class="text-xs font-medium text-foreground/85">
                {{ hasActiveFilters ? 'No matching tasks' : col.emptyTitle }}
              </p>
              <p class="mt-1 max-w-[220px] text-xs text-muted-foreground">
                {{
                  hasActiveFilters
                    ? 'Try clearing your search or priority filter.'
                    : col.emptyHint
                }}
              </p>
              <Button
                v-if="!hasActiveFilters && col.status === 'todo'"
                type="button"
                variant="outline"
                size="sm"
                class="mt-3 h-7 text-xs cursor-pointer"
                @click="openNewDialog('todo')"
              >
                <Plus class="h-3 w-3" />
                Add a task
              </Button>
            </div>
          </div>
        </ScrollArea>
      </section>
    </div>

    <!-- Roomy New / Edit Task Dialog -->
    <Dialog v-model:open="formDialogOpen">
      <DialogContent class="sm:max-w-lg border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle class="font-heading text-base font-semibold">
            {{ isEditing ? 'Edit Task' : 'New Task' }}
          </DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            {{
              isEditing
                ? 'Update the title, notes, status, priority, or due date for this task.'
                : 'Create a task to track your work and auto-fill your daily standups.'
            }}
          </DialogDescription>
        </DialogHeader>

        <form class="space-y-4" @submit.prevent="handleSaveForm">
          <div class="space-y-1.5">
            <Label for="task-title" class="text-xs text-muted-foreground">Task Title</Label>
            <Input
              id="task-title"
              v-model="formTitle"
              type="text"
              required
              placeholder="e.g., Finish login page or review team notes"
              class="bg-background"
            />
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="task-desc" class="text-xs text-muted-foreground">Details</Label>
              <span class="text-[11px] text-muted-foreground/70">Optional</span>
            </div>
            <Textarea
              id="task-desc"
              v-model="formDescription"
              rows="3"
              placeholder="Add helpful notes, steps, or links..."
              class="bg-background text-sm"
            />
          </div>

          <!-- Spacious 2-Column Row for Status & Priority -->
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label class="text-xs text-muted-foreground">Status</Label>
              <Select v-model="formStatus">
                <SelectTrigger aria-label="Task status" class="w-full bg-background text-xs cursor-pointer">
                  <SelectValue placeholder="Choose status" />
                </SelectTrigger>
                <SelectContent class="border-border bg-card text-foreground">
                  <SelectItem value="todo">To Do</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="done">Done</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div class="space-y-1.5">
              <Label class="text-xs text-muted-foreground">Priority</Label>
              <Select v-model="formPriority">
                <SelectTrigger aria-label="Task priority" class="w-full bg-background text-xs cursor-pointer">
                  <SelectValue placeholder="Choose priority" />
                </SelectTrigger>
                <SelectContent class="border-border bg-card text-foreground">
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <!-- Dedicated Due Date Row -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="task-due" class="text-xs text-muted-foreground">Due Date</Label>
              <span class="text-[11px] text-muted-foreground/70">Optional — highlights red if past due</span>
            </div>
            <DatePicker
              id="task-due"
              v-model="formDueDate"
              clearable
              placeholder="No due date"
              aria-label="Task due date"
            />
          </div>

          <DialogFooter class="gap-2 pt-1 sm:gap-2">
            <Button type="button" variant="outline" size="sm" class="cursor-pointer" @click="formDialogOpen = false">
              Cancel
            </Button>
            <Button type="submit" size="sm" class="cursor-pointer">
              {{ isEditing ? 'Save Changes' : 'Save Task' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Delete Confirmation Dialog -->
    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete this task?"
      :description="deleteDescription"
      confirm-label="Delete"
      @confirm="confirmDelete"
    />
  </BlurFade>
</template>
