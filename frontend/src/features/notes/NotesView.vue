<script setup lang="ts">
import {
  Bold,
  BookOpen,
  Bug,
  Check,
  Code,
  Code2,
  Copy,
  Eye,
  GitPullRequest,
  Heading2,
  List,
  Pencil,
  PenLine,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import EmptyState from '@/components/shared/EmptyState.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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
import type { LocalDevNote } from '@/db/keiro-db'
import { devNoteRepo } from '@/db/repositories'
import { renderSafeMarkdown } from '@/lib/markdown'
import {
  applyNoteTemplateContent,
  findNoteTemplateById,
  NOTE_STARTER_TEMPLATES,
  stripMarkdownForPreview,
  type NoteStarterTemplate,
} from '@/lib/note-templates'
import { useSyncStore } from '@/stores/sync'

const route = useRoute()
const router = useRouter()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
const notes = ref<LocalDevNote[]>([])
const searchQuery = ref<string>('')
const categoryFilter = ref<'all' | LocalDevNote['category']>('all')

// View state: 'read' (clean distraction-free reader) vs 'edit' (Write / Preview composer)
const viewMode = ref<'read' | 'edit'>('edit')
const editorTab = ref<'write' | 'preview'>('write')
const selectedId = ref<string | null>(null)
const renderedHtml = ref<string>('')
const copied = ref<boolean>(false)
const templateMenuOpen = ref<boolean>(false)

// Active editor fields
const title = ref<string>('')
const category = ref<LocalDevNote['category']>('til')
const contentMarkdown = ref<string>('')
const isPinned = ref<boolean>(false)

// Baseline snapshot to detect unsaved changes
const initialSnapshot = ref<{
  title: string
  category: LocalDevNote['category']
  content: string
  pinned: boolean
}>({
  title: '',
  category: 'til',
  content: '',
  pinned: false,
})

// Pending navigation guard when discarding unsaved changes
const discardDialogOpen = ref<boolean>(false)
const pendingAction = ref<(() => void) | null>(null)

// Delete confirmation dialog state
const deleteDialogOpen = ref<boolean>(false)
const deleteTarget = ref<LocalDevNote | null>(null)

const categoryLabels: Record<LocalDevNote['category'], string> = {
  bug: 'Bug Fix',
  til: 'Lesson Learned',
  snippet: 'Code Snippet',
  architecture: 'Design Note',
}

const filterTabs: Array<{ value: 'all' | LocalDevNote['category']; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'bug', label: 'Bug Fix' },
  { value: 'til', label: 'Lesson' },
  { value: 'snippet', label: 'Snippet' },
  { value: 'architecture', label: 'Design' },
]

const noteTemplates = NOTE_STARTER_TEMPLATES

const selectedNote = computed<LocalDevNote | null>(() => {
  if (!selectedId.value) return null
  return notes.value.find((n) => n.id === selectedId.value) ?? null
})

const hasUnsavedChanges = computed<boolean>(() => {
  if (viewMode.value !== 'edit') return false
  return (
    title.value !== initialSnapshot.value.title ||
    category.value !== initialSnapshot.value.category ||
    contentMarkdown.value !== initialSnapshot.value.content ||
    isPinned.value !== initialSnapshot.value.pinned
  )
})

const filteredNotes = computed<LocalDevNote[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return notes.value.filter((note) => {
    if (categoryFilter.value !== 'all' && note.category !== categoryFilter.value) {
      return false
    }
    if (!q) return true
    return (
      note.title.toLowerCase().includes(q) ||
      note.content_markdown.toLowerCase().includes(q) ||
      categoryLabels[note.category].toLowerCase().includes(q)
    )
  })
})

const deleteDescription = computed<string>(() => {
  if (!deleteTarget.value) {
    return "This note will be permanently removed. This can't be undone."
  }
  return `Remove "${deleteTarget.value.title}" from your saved notes. This can't be undone.`
})

function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function captureSnapshot(): void {
  initialSnapshot.value = {
    title: title.value,
    category: category.value,
    content: contentMarkdown.value,
    pinned: isPinned.value,
  }
}

function runWithUnsavedGuard(action: () => void): void {
  if (hasUnsavedChanges.value) {
    pendingAction.value = action
    discardDialogOpen.value = true
    return
  }
  action()
}

function confirmDiscard(): void {
  const action = pendingAction.value
  pendingAction.value = null
  discardDialogOpen.value = false
  action?.()
}

function openNoteReader(note: LocalDevNote): void {
  selectedId.value = note.id
  title.value = note.title
  category.value = note.category
  contentMarkdown.value = note.content_markdown
  isPinned.value = note.is_pinned
  captureSnapshot()
  viewMode.value = 'read'
}

function handleSelectNote(note: LocalDevNote): void {
  if (selectedId.value === note.id && viewMode.value === 'read') return
  runWithUnsavedGuard(() => openNoteReader(note))
}

function openNewNote(): void {
  selectedId.value = null
  title.value = ''
  category.value = 'til'
  contentMarkdown.value = ''
  isPinned.value = false
  captureSnapshot()
  editorTab.value = 'write'
  viewMode.value = 'edit'
}

function handleNewNoteClick(): void {
  runWithUnsavedGuard(() => openNewNote())
}

function enterEditMode(): void {
  if (!selectedNote.value) return
  title.value = selectedNote.value.title
  category.value = selectedNote.value.category
  contentMarkdown.value = selectedNote.value.content_markdown
  isPinned.value = selectedNote.value.is_pinned
  captureSnapshot()
  editorTab.value = 'write'
  viewMode.value = 'edit'
}

function cancelEditing(): void {
  if (selectedNote.value) {
    openNoteReader(selectedNote.value)
  } else {
    openNewNote()
  }
}

function applyTemplate(tpl: NoteStarterTemplate): void {
  category.value = tpl.category
  contentMarkdown.value = applyNoteTemplateContent(contentMarkdown.value, tpl)
  editorTab.value = 'write'
  templateMenuOpen.value = false

  if (!title.value.trim()) {
    void nextTick(() => {
      document.getElementById('note-title')?.focus()
    })
  }
}

function handleRouteActionQuery(): void {
  if (route.query.action === 'new') {
    openNewNote()
    const tplId = typeof route.query.template === 'string' ? route.query.template : ''
    const tpl = tplId ? findNoteTemplateById(tplId) : null
    if (tpl) {
      applyTemplate(tpl)
    }
    void router.replace({ path: '/notes', query: {} })
  }
}

function insertFormatting(type: 'heading' | 'bold' | 'list' | 'code'): void {
  const snippets: Record<typeof type, string> = {
    heading: '\n## Section Heading\n',
    bold: '**important text**',
    list: '\n- First point\n- Second point\n',
    code: '\n```ts\n// Code snippet\n```\n',
  }
  const current = contentMarkdown.value
  contentMarkdown.value = current ? `${current}${snippets[type]}` : snippets[type].trimStart()
  editorTab.value = 'write'
}

async function handleTogglePinOnSaved(): Promise<void> {
  if (!selectedNote.value) return
  const nextPinned = !selectedNote.value.is_pinned
  await devNoteRepo.upsert({
    ...selectedNote.value,
    is_pinned: nextPinned,
    client_updated_at: new Date().toISOString(),
  })
  isPinned.value = nextPinned
  toast.success(nextPinned ? 'Note pinned to top.' : 'Note unpinned.')
  await loadNotes()
  void syncStore.syncNow()
}

async function handleCopyNote(): Promise<void> {
  if (!selectedNote.value) return
  const payload = `${selectedNote.value.title}\n\n${selectedNote.value.content_markdown}`
  await navigator.clipboard.writeText(payload.trim())
  copied.value = true
  toast.success('Note copied to clipboard.')
  setTimeout(() => {
    copied.value = false
  }, 1600)
}

async function loadNotes(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  notes.value = await devNoteRepo.listActive()

  const deepLinkId = typeof route.query.note === 'string' ? route.query.note : null
  if (deepLinkId) {
    const match = notes.value.find((n) => n.id === deepLinkId)
    if (match) {
      openNoteReader(match)
    }
  } else {
    handleRouteActionQuery()
  }
  loading.value = false
}

async function handleSave(): Promise<void> {
  if (!title.value.trim()) {
    toast.error('Please enter a note title.')
    return
  }

  const wasUpdate = selectedId.value !== null

  const saved = await devNoteRepo.upsert({
    id: selectedId.value ?? crypto.randomUUID(),
    title: title.value.trim(),
    category: category.value,
    content_markdown: contentMarkdown.value,
    is_pinned: isPinned.value,
    client_updated_at: new Date().toISOString(),
    deleted_at: null,
  })

  selectedId.value = saved.id
  captureSnapshot()
  toast.success(wasUpdate ? 'Note updated.' : 'Note saved.')
  await loadNotes()
  openNoteReader(saved)
  void syncStore.syncNow()
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value
  if (!target) return
  deleteDialogOpen.value = false
  await new Promise((resolve) => setTimeout(resolve, 130))
  await devNoteRepo.softDelete(target.id)
  toast.success('Note deleted.')
  await loadNotes()

  if (selectedId.value === target.id) {
    const nextNote = notes.value[0] ?? null
    if (nextNote) {
      openNoteReader(nextNote)
    } else {
      openNewNote()
    }
  }
  void syncStore.syncNow()
}

watch(
  () => route.query.note,
  (nextId) => {
    if (typeof nextId === 'string') {
      const match = notes.value.find((n) => n.id === nextId)
      if (match) openNoteReader(match)
    }
  },
)

watch(
  () => route.query.action,
  (nextAction) => {
    if (nextAction === 'new') {
      handleRouteActionQuery()
    }
  },
)

watch(
  [contentMarkdown, viewMode, editorTab],
  async () => {
    if (viewMode.value === 'read' || editorTab.value === 'preview') {
      renderedHtml.value = await renderSafeMarkdown(contentMarkdown.value || '*No content yet.*')
    }
  },
  { immediate: true },
)

onMounted(() => {
  void loadNotes(true)
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Notes"
      subtitle="Save bug fixes, lessons learned, and code snippets — searchable even without internet."
    >
      <template #actions>
        <Button
          type="button"
          size="sm"
          class="cursor-pointer active:scale-[0.98]"
          @click="handleNewNoteClick"
        >
          <Plus class="h-3.5 w-3.5" />
          New Note
        </Button>
      </template>
    </PageHeader>

    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <!-- Left Saved Notes Sidebar -->
      <section class="lg:col-span-5 space-y-3">
        <div class="flex items-center gap-2">
          <div class="relative flex-1">
            <Search class="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              v-model="searchQuery"
              type="search"
              placeholder="Search notes..."
              class="h-9 bg-card pl-8 text-xs"
            />
          </div>
          <span v-if="!loading" class="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
            {{ filteredNotes.length }} {{ filteredNotes.length === 1 ? 'note' : 'notes' }}
          </span>
        </div>

        <!-- Category Filter Tabs with motion-v gliding active pill -->
        <div class="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1">
          <button
            v-for="tab in filterTabs"
            :key="tab.value"
            type="button"
            class="relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
            :class="
              categoryFilter === tab.value
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="categoryFilter = tab.value"
          >
            <motion.span
              v-if="categoryFilter === tab.value"
              layout-id="keiro-notes-cat-pill"
              :transition="{ type: 'spring', stiffness: 450, damping: 34 }"
              class="absolute inset-0 rounded-md bg-accent"
            />
            <span class="relative z-10">{{ tab.label }}</span>
          </button>
        </div>

        <!-- Loading / Empty / Notes List -->
        <Transition name="keiro-page" mode="out-in">
          <div v-if="loading" key="loading" class="space-y-2" aria-label="Loading notes">
            <div
              v-for="idx in 3"
              :key="idx"
              class="rounded-xl border border-border bg-card p-3.5 space-y-2"
            >
              <div class="flex items-center justify-between">
                <Skeleton class="h-4 w-20 rounded-full" />
                <Skeleton class="h-3 w-10" />
              </div>
              <Skeleton class="h-4 w-3/4" />
              <Skeleton class="h-3 w-full" />
            </div>
          </div>

          <div v-else-if="notes.length === 0" key="empty-all">
            <EmptyState
              title="No notes yet"
              description="Write your first bug fix, lesson learned, or code snippet in the editor on the right."
            >
              <template #icon><Code2 class="h-4 w-4" /></template>
            </EmptyState>
          </div>

          <div v-else-if="filteredNotes.length === 0" key="empty-filter">
            <EmptyState
              title="No matching notes"
              description="Try another search word or switch back to All categories."
            >
              <template #icon><Search class="h-4 w-4" /></template>
            </EmptyState>
          </div>

          <ScrollArea v-else key="list" class="[&_[data-slot=scroll-area-viewport]]:lg:max-h-[540px]">
            <ul v-auto-animate="{ duration: 220, easing: 'ease-out' }" class="space-y-2 pr-1">
              <li v-for="note in filteredNotes" :key="note.id">
                <button
                  type="button"
                  class="w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer"
                  :class="
                    selectedId === note.id
                      ? 'border-foreground/40 bg-accent/70'
                      : 'border-border bg-card hover:bg-accent/40'
                  "
                  @click="handleSelectNote(note)"
                >
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5">
                      <Badge variant="secondary" class="font-mono text-[10px]">
                        {{ categoryLabels[note.category] }}
                      </Badge>
                      <Badge
                        v-if="note.is_pinned"
                        variant="outline"
                        class="gap-1 px-1.5 py-0 font-mono text-[10px] text-foreground"
                      >
                        <Pin class="h-2.5 w-2.5" />
                        Pinned
                      </Badge>
                    </div>
                    <span class="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {{ formatShortDate(note.client_updated_at) }}
                    </span>
                  </div>
                  <p class="mt-2 truncate font-heading text-sm font-semibold text-foreground">
                    {{ note.title }}
                  </p>
                  <p class="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {{ stripMarkdownForPreview(note.content_markdown) }}
                  </p>
                </button>
              </li>
            </ul>
          </ScrollArea>
        </Transition>
      </section>

      <!-- Right Reader / Editor Panel inside Vue Bits SpotlightCard -->
      <div class="lg:col-span-7">
        <SpotlightCard class="bg-gradient-to-t from-card via-card to-card/60">
          <div class="p-5">
            <Transition name="keiro-page" mode="out-in">
              <!-- CLEAN READER MODE (when viewing a saved note) -->
              <article v-if="viewMode === 'read' && selectedNote" :key="`read-${selectedNote.id}`" class="space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div class="space-y-1.5 min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" class="font-mono text-[11px]">
                        {{ categoryLabels[selectedNote.category] }}
                      </Badge>
                      <Badge
                        v-if="selectedNote.is_pinned"
                        variant="outline"
                        class="gap-1 font-mono text-[10px]"
                      >
                        <Pin class="h-2.5 w-2.5" />
                        Pinned
                      </Badge>
                      <span class="font-mono text-xs text-muted-foreground tabular-nums">
                        Updated {{ formatShortDate(selectedNote.client_updated_at) }}
                      </span>
                    </div>
                    <h2 class="font-heading text-xl font-semibold tracking-tight text-foreground break-words">
                      {{ selectedNote.title }}
                    </h2>
                  </div>

                  <div class="flex items-center gap-1 shrink-0">
                    <Tooltip>
                      <TooltipTrigger as-child>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          class="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                          @click="handleCopyNote"
                        >
                          <Check v-if="copied" class="h-3.5 w-3.5 text-status-synced" />
                          <Copy v-else class="h-3.5 w-3.5" />
                          {{ copied ? 'Copied' : 'Copy' }}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent class="text-xs">Copy note to clipboard</TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger as-child>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label="Toggle pin"
                          class="cursor-pointer"
                          :class="
                            selectedNote.is_pinned
                              ? 'border-foreground bg-accent text-foreground'
                              : 'text-muted-foreground hover:text-foreground'
                          "
                          @click="handleTogglePinOnSaved"
                        >
                          <Pin class="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent class="text-xs">
                        {{ selectedNote.is_pinned ? 'Unpin note' : 'Pin note to top' }}
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger as-child>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          class="h-8 px-2.5 text-xs cursor-pointer"
                          @click="enterEditMode"
                        >
                          <Pencil class="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent class="text-xs">Edit this note</TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger as-child>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Delete note"
                          class="text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                          @click="
                            () => {
                              deleteTarget = selectedNote
                              deleteDialogOpen = true
                            }
                          "
                        >
                          <Trash2 class="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent class="text-xs">Delete note</TooltipContent>
                    </Tooltip>
                  </div>
                </div>

                <!-- DOMPurify-sanitized rendered note content -->
                <!-- eslint-disable vue/no-v-html -->
                <div
                  class="min-h-[260px] text-sm leading-relaxed text-foreground space-y-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border [&_pre]:p-3.5 [&_pre]:text-xs [&_code]:font-mono [&_h2]:font-heading [&_h2]:text-base [&_h2]:font-semibold [&_h2]:pt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                  v-html="renderedHtml"
                />
                <!-- eslint-enable vue/no-v-html -->
              </article>

              <!-- WRITE / PREVIEW EDITOR MODE -->
              <form v-else key="editor" class="space-y-4" @submit.prevent="handleSave">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <!-- Write / Preview Tabs with motion-v gliding active pill -->
                  <div class="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                    <button
                      type="button"
                      class="relative inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer"
                      :class="editorTab === 'write' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'"
                      @click="editorTab = 'write'"
                    >
                      <motion.span
                        v-if="editorTab === 'write'"
                        layout-id="keiro-editor-mode-pill"
                        :transition="{ type: 'spring', stiffness: 450, damping: 34 }"
                        class="absolute inset-0 rounded-md bg-accent"
                      />
                      <PenLine class="relative z-10 h-3 w-3" />
                      <span class="relative z-10">Write</span>
                    </button>
                    <button
                      type="button"
                      class="relative inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer"
                      :class="editorTab === 'preview' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'"
                      @click="editorTab = 'preview'"
                    >
                      <motion.span
                        v-if="editorTab === 'preview'"
                        layout-id="keiro-editor-mode-pill"
                        :transition="{ type: 'spring', stiffness: 450, damping: 34 }"
                        class="absolute inset-0 rounded-md bg-accent"
                      />
                      <Eye class="relative z-10 h-3 w-3" />
                      <span class="relative z-10">Preview</span>
                    </button>
                  </div>

                  <div class="flex items-center gap-1.5">
                    <span
                      v-if="hasUnsavedChanges"
                      class="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground mr-1"
                    >
                      <span class="size-1.5 rounded-full bg-status-pending" />
                      Unsaved
                    </span>

                    <!-- Templates Popover -->
                    <Popover v-model:open="templateMenuOpen">
                      <PopoverTrigger as-child>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          class="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <Sparkles class="h-3.5 w-3.5" />
                          Templates
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" :collision-padding="12" class="w-64 p-1.5 border-border bg-card">
                        <p class="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          Starter Templates
                        </p>
                        <button
                          v-for="tpl in noteTemplates"
                          :key="tpl.id"
                          type="button"
                          class="flex w-full flex-col rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent cursor-pointer"
                          @click="applyTemplate(tpl)"
                        >
                          <span class="flex items-center gap-1.5 text-xs font-medium text-foreground">
                            <Bug v-if="tpl.icon === 'bug'" class="h-3.5 w-3.5 text-muted-foreground" />
                            <Users v-else-if="tpl.icon === 'users'" class="h-3.5 w-3.5 text-muted-foreground" />
                            <GitPullRequest v-else-if="tpl.icon === 'git-pull-request'" class="h-3.5 w-3.5 text-muted-foreground" />
                            <BookOpen v-else-if="tpl.icon === 'book-open'" class="h-3.5 w-3.5 text-muted-foreground" />
                            <Code2 v-else class="h-3.5 w-3.5 text-muted-foreground" />
                            {{ tpl.label }}
                          </span>
                          <span class="mt-0.5 text-[11px] text-muted-foreground">{{ tpl.description }}</span>
                        </button>
                      </PopoverContent>
                    </Popover>

                    <Tooltip>
                      <TooltipTrigger as-child>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label="Toggle pin"
                          class="cursor-pointer"
                          :class="
                            isPinned
                              ? 'border-foreground bg-accent text-foreground'
                              : 'text-muted-foreground hover:text-foreground'
                          "
                          @click="isPinned = !isPinned"
                        >
                          <Pin class="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent class="text-xs">
                        {{ isPinned ? 'Pinned to top' : 'Pin note to top' }}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </div>

                <!-- Title & Category -->
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div class="sm:col-span-3 space-y-1.5">
                    <Label for="note-title" class="text-xs text-muted-foreground">Title</Label>
                    <Input
                      id="note-title"
                      v-model="title"
                      type="text"
                      required
                      placeholder="Note title (e.g., Fix login error on Safari)"
                      class="bg-background font-medium"
                    />
                  </div>
                  <div class="space-y-1.5">
                    <Label class="text-xs text-muted-foreground">Category</Label>
                    <Select v-model="category">
                      <SelectTrigger aria-label="Note category" class="w-full bg-background text-xs cursor-pointer">
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent class="border-border bg-card text-foreground">
                        <SelectItem value="bug">Bug Fix</SelectItem>
                        <SelectItem value="til">Lesson Learned</SelectItem>
                        <SelectItem value="snippet">Code Snippet</SelectItem>
                        <SelectItem value="architecture">Design Note</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <!-- Write Tab with One-Click Formatting Toolbar -->
                <div v-if="editorTab === 'write'" class="space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <Label for="note-body" class="text-xs text-muted-foreground">Content</Label>
                    <div class="flex items-center gap-0.5 rounded-md border border-border bg-background p-0.5">
                      <Tooltip>
                        <TooltipTrigger as-child>
                          <button
                            type="button"
                            aria-label="Insert heading"
                            class="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
                            @click="insertFormatting('heading')"
                          >
                            <Heading2 class="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent class="text-xs">Add Heading</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger as-child>
                          <button
                            type="button"
                            aria-label="Insert bold text"
                            class="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
                            @click="insertFormatting('bold')"
                          >
                            <Bold class="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent class="text-xs">Add Bold Text</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger as-child>
                          <button
                            type="button"
                            aria-label="Insert bullet list"
                            class="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
                            @click="insertFormatting('list')"
                          >
                            <List class="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent class="text-xs">Add Bullet List</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger as-child>
                          <button
                            type="button"
                            aria-label="Insert code block"
                            class="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
                            @click="insertFormatting('code')"
                          >
                            <Code class="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent class="text-xs">Add Code Block</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>

                  <!-- Compact Single-Row Starter Templates when composing a blank new note -->
                  <div v-auto-animate="{ duration: 180, easing: 'ease-out' }">
                    <div
                      v-if="!selectedId && !contentMarkdown.trim()"
                      class="rounded-lg border border-dashed border-border/80 bg-background/60 px-3 py-2.5 space-y-2"
                    >
                      <p class="text-[11px] text-muted-foreground">
                        Start quickly with a template:
                      </p>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <button
                          v-for="tpl in noteTemplates"
                          :key="`quick-${tpl.id}`"
                          type="button"
                          class="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-border-hover hover:bg-accent cursor-pointer"
                          @click="applyTemplate(tpl)"
                        >
                          <Bug v-if="tpl.icon === 'bug'" class="h-3 w-3 text-muted-foreground" />
                          <Users v-else-if="tpl.icon === 'users'" class="h-3 w-3 text-muted-foreground" />
                          <GitPullRequest v-else-if="tpl.icon === 'git-pull-request'" class="h-3 w-3 text-muted-foreground" />
                          <BookOpen v-else-if="tpl.icon === 'book-open'" class="h-3 w-3 text-muted-foreground" />
                          <Code2 v-else class="h-3 w-3 text-muted-foreground" />
                          {{ tpl.shortLabel }}
                        </button>
                      </div>
                    </div>
                  </div>

                  <Textarea
                    id="note-body"
                    v-model="contentMarkdown"
                    rows="9"
                    placeholder="Write in Markdown or use the formatting buttons above..."
                    class="min-h-[200px] bg-background font-mono text-xs leading-relaxed"
                  />
                </div>

                <!-- Preview Tab (DOMPurify-sanitized HTML) -->
                <!-- eslint-disable vue/no-v-html -->
                <div
                  v-else
                  class="min-h-[268px] rounded-lg border border-border bg-background p-4 text-sm leading-relaxed space-y-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border [&_pre]:p-3 [&_pre]:text-xs [&_code]:font-mono [&_h2]:font-heading [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
                  v-html="renderedHtml"
                />
                <!-- eslint-enable vue/no-v-html -->

                <div class="flex items-center justify-end gap-2 pt-1">
                  <Button
                    v-if="selectedNote"
                    type="button"
                    variant="outline"
                    size="sm"
                    class="cursor-pointer"
                    @click="cancelEditing"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" class="cursor-pointer active:scale-[0.98]">
                    {{ selectedId ? 'Save Changes' : 'Save Note' }}
                  </Button>
                </div>
              </form>
            </Transition>
          </div>
        </SpotlightCard>
      </div>
    </div>

    <!-- Unsaved Changes Guard -->
    <ConfirmDialog
      v-model:open="discardDialogOpen"
      title="Discard unsaved changes?"
      description="You have edits that haven't been saved yet. Leave without saving?"
      confirm-label="Discard"
      @confirm="confirmDiscard"
    />

    <!-- Delete Note Confirmation -->
    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete this note?"
      :description="deleteDescription"
      confirm-label="Delete"
      @confirm="confirmDelete"
    />
  </BlurFade>
</template>
