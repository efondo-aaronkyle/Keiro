<script setup lang="ts">
import { Code2, Eye, PenLine, Pin, Plus, Search, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import EmptyState from '@/components/shared/EmptyState.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import type { LocalDevNote } from '@/db/keiro-db'
import { devNoteRepo } from '@/db/repositories'
import { renderSafeMarkdown } from '@/lib/markdown'
import { useSyncStore } from '@/stores/sync'

const route = useRoute()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
const notes = ref<LocalDevNote[]>([])
const searchQuery = ref<string>('')
const categoryFilter = ref<'all' | LocalDevNote['category']>('all')
const selectedId = ref<string | null>(null)
const editorMode = ref<'write' | 'preview'>('write')
const renderedHtml = ref<string>('')

// Active editor fields
const title = ref<string>('')
const category = ref<LocalDevNote['category']>('til')
const contentMarkdown = ref<string>('')
const isPinned = ref<boolean>(false)

const deleteDialogOpen = ref<boolean>(false)
const deleteTarget = ref<LocalDevNote | null>(null)

const deleteDescription = computed<string>(() => {
  if (!deleteTarget.value) {
    return "This note will be permanently removed. This can't be undone."
  }
  return `Remove "${deleteTarget.value.title}" from your saved notes. This can't be undone.`
})

const categories: Array<{ value: 'all' | LocalDevNote['category']; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'bug', label: 'Bug' },
  { value: 'til', label: 'TIL' },
  { value: 'snippet', label: 'Snippet' },
  { value: 'architecture', label: 'Architecture' },
]

const filteredNotes = computed<LocalDevNote[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return notes.value.filter((note) => {
    if (categoryFilter.value !== 'all' && note.category !== categoryFilter.value) {
      return false
    }
    if (!q) return true
    return (
      note.title.toLowerCase().includes(q) || note.content_markdown.toLowerCase().includes(q)
    )
  })
})

function selectNote(note: LocalDevNote): void {
  selectedId.value = note.id
  title.value = note.title
  category.value = note.category
  contentMarkdown.value = note.content_markdown
  isPinned.value = note.is_pinned
  editorMode.value = 'preview'
}

async function loadNotes(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  notes.value = await devNoteRepo.listActive()

  const deepLinkId = typeof route.query.note === 'string' ? route.query.note : null
  if (deepLinkId) {
    const match = notes.value.find((n) => n.id === deepLinkId)
    if (match) selectNote(match)
  }
  loading.value = false
}

function startNewNote(useBugTemplate = false): void {
  selectedId.value = null
  title.value = ''
  category.value = useBugTemplate ? 'bug' : 'til'
  isPinned.value = false
  contentMarkdown.value = useBugTemplate
    ? '## Symptom\n\n## Root Cause\n\n## Fix\n```php\n// Paste fix snippet here\n```'
    : ''
  editorMode.value = 'write'
}

async function handleSave(): Promise<void> {
  if (!title.value.trim()) {
    toast.error('Please enter a note title.')
    return
  }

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
  toast.success('Note saved.')
  await loadNotes()
  void syncStore.syncNow()
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value
  if (!target) return
  deleteDialogOpen.value = false
  await new Promise((resolve) => setTimeout(resolve, 130))
  await devNoteRepo.softDelete(target.id)
  if (selectedId.value === target.id) {
    startNewNote(false)
  }
  toast.success('Note deleted.')
  await loadNotes()
  void syncStore.syncNow()
}

watch(
  () => route.query.note,
  (nextId) => {
    if (typeof nextId === 'string') {
      const match = notes.value.find((n) => n.id === nextId)
      if (match) selectNote(match)
    }
  },
)

watch([contentMarkdown, editorMode], async () => {
  if (editorMode.value === 'preview') {
    renderedHtml.value = await renderSafeMarkdown(contentMarkdown.value || '*Empty note.*')
  }
})

onMounted(() => {
  void loadNotes(true)
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Bug & TIL Journal"
      subtitle="Save bug fixes, lessons learned, and code snippets — searchable even without internet."
    >
      <template #actions>
        <Button type="button" variant="outline" size="sm" class="cursor-pointer" @click="startNewNote(true)">
          Bug Template
        </Button>
        <Button type="button" size="sm" class="cursor-pointer" @click="startNewNote(false)">
          <Plus class="h-3.5 w-3.5" />
          New Note
        </Button>
      </template>
    </PageHeader>

    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <!-- Left List & Search -->
      <section class="lg:col-span-5 space-y-3">
        <div class="relative">
          <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            type="search"
            placeholder="Search notes offline..."
            class="bg-card pl-9"
          />
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="cat in categories"
            :key="cat.value"
            type="button"
            class="rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
            :class="
              categoryFilter === cat.value
                ? 'border-foreground bg-accent text-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            "
            @click="categoryFilter = cat.value"
          >
            {{ cat.label }}
          </button>
        </div>

        <div v-if="loading" class="space-y-2" aria-label="Loading notes">
          <div
            v-for="idx in 3"
            :key="idx"
            class="rounded-xl border border-border bg-card p-3.5 space-y-2"
          >
            <div class="flex items-center justify-between">
              <Skeleton class="h-4 w-14 rounded-full" />
              <Skeleton class="h-3 w-3 rounded-sm" />
            </div>
            <Skeleton class="h-4 w-3/4" />
            <Skeleton class="h-3 w-full" />
            <Skeleton class="h-3 w-2/3" />
          </div>
        </div>

        <ScrollArea v-else class="[&_[data-slot=scroll-area-viewport]]:lg:max-h-[540px]">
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
                @click="selectNote(note)"
              >
                <div class="flex items-center justify-between gap-2">
                  <Badge variant="secondary" class="font-mono text-[10px] uppercase">
                    {{ note.category }}
                  </Badge>
                  <Pin v-if="note.is_pinned" class="h-3 w-3 text-foreground" />
                </div>
                <p class="mt-1.5 truncate font-heading text-sm font-semibold text-foreground">
                  {{ note.title }}
                </p>
                <p class="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {{ note.content_markdown || 'No content yet.' }}
                </p>
              </button>
            </li>

            <li v-if="filteredNotes.length === 0">
              <EmptyState
                title="No matching notes"
                description="Save a bug fix, code snippet, or lesson learned using the editor on the right."
              >
                <template #icon><Code2 class="h-4 w-4" /></template>
              </EmptyState>
            </li>
          </ul>
        </ScrollArea>
      </section>

      <!-- Right Editor / Preview -->
      <section class="lg:col-span-7 rounded-xl border border-border bg-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div class="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer"
              :class="editorMode === 'write' ? 'bg-accent text-foreground' : 'text-muted-foreground'"
              @click="editorMode = 'write'"
            >
              <PenLine class="h-3 w-3" />
              Write
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer"
              :class="editorMode === 'preview' ? 'bg-accent text-foreground' : 'text-muted-foreground'"
              @click="editorMode = 'preview'"
            >
              <Eye class="h-3 w-3" />
              Preview
            </button>
          </div>

          <div class="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Toggle pin"
              class="cursor-pointer"
              :class="isPinned ? 'border-foreground bg-accent text-foreground' : 'text-muted-foreground'"
              @click="isPinned = !isPinned"
            >
              <Pin class="h-3.5 w-3.5" />
            </Button>
            <Button
              v-if="selectedId"
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Delete note"
              class="text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
              @click="
                () => {
                  const found = notes.find((n) => n.id === selectedId)
                  if (found) {
                    deleteTarget = found
                    deleteDialogOpen = true
                  }
                }
              "
            >
              <Trash2 class="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <form class="space-y-3" @submit.prevent="handleSave">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              v-model="title"
              type="text"
              required
              placeholder="Note title (e.g., Fix CORS on Docker Vite)"
              class="sm:col-span-3 bg-background font-medium"
            />
            <Select v-model="category">
              <SelectTrigger aria-label="Note category" class="w-full bg-background text-xs cursor-pointer">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent class="border-border bg-card text-foreground">
                <SelectItem value="bug">Bug</SelectItem>
                <SelectItem value="til">TIL</SelectItem>
                <SelectItem value="snippet">Snippet</SelectItem>
                <SelectItem value="architecture">Architecture</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Textarea
            v-if="editorMode === 'write'"
            v-model="contentMarkdown"
            rows="12"
            placeholder="Write in Markdown... Wrap code in triple backticks (```php or ```ts) to highlight syntax."
            class="min-h-[260px] bg-background font-mono text-xs leading-relaxed"
          />

          <!-- DOMPurify-sanitized HTML preview -->
          <!-- eslint-disable vue/no-v-html -->
          <div
            v-else
            class="min-h-[260px] rounded-lg border border-border bg-background p-4 text-sm leading-relaxed space-y-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:p-3 [&_pre]:text-xs [&_code]:font-mono [&_h2]:font-heading [&_h2]:text-base [&_h2]:font-semibold"
            v-html="renderedHtml"
          />
          <!-- eslint-enable vue/no-v-html -->

          <div class="flex justify-end">
            <Button type="submit" size="sm" class="cursor-pointer">Save Note</Button>
          </div>
        </form>
      </section>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete this note?"
      :description="deleteDescription"
      confirm-label="Delete"
      @confirm="confirmDelete"
    />
  </BlurFade>
</template>
