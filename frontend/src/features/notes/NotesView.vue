<script setup lang="ts">
import { Eye, PenLine, Pin, Plus, Search, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import type { LocalDevNote } from '@/db/keiro-db'
import { devNoteRepo } from '@/db/repositories'
import { renderSafeMarkdown } from '@/lib/markdown'
import { useSyncStore } from '@/stores/sync'

const syncStore = useSyncStore()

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

async function loadNotes(): Promise<void> {
  notes.value = await devNoteRepo.listActive()
}

function selectNote(note: LocalDevNote): void {
  selectedId.value = note.id
  title.value = note.title
  category.value = note.category
  contentMarkdown.value = note.content_markdown
  isPinned.value = note.is_pinned
  editorMode.value = 'preview'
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
  toast.success('Note saved locally.')
  await loadNotes()
  void syncStore.syncNow()
}

async function handleDelete(id: string): Promise<void> {
  await devNoteRepo.softDelete(id)
  if (selectedId.value === id) {
    startNewNote(false)
  }
  toast.success('Note deleted.')
  await loadNotes()
  void syncStore.syncNow()
}

watch([contentMarkdown, editorMode], async () => {
  if (editorMode.value === 'preview') {
    renderedHtml.value = await renderSafeMarkdown(contentMarkdown.value || '*Empty note.*')
  }
})

onMounted(() => {
  void loadNotes()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1">
        <h1 class="font-heading text-2xl font-semibold tracking-tight">Bug &amp; TIL Journal</h1>
        <p class="text-sm text-muted-foreground">
          Offline-searchable engineering notes with sanitized Markdown and Shiki code blocks.
        </p>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent cursor-pointer"
          @click="startNewNote(true)"
        >
          Bug Template
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer"
          @click="startNewNote(false)"
        >
          <Plus class="h-3.5 w-3.5" />
          New Note
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <!-- Left List & Search -->
      <section class="lg:col-span-5 space-y-3">
        <div class="relative">
          <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search notes offline..."
            class="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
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

        <ul v-auto-animate class="space-y-2">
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
                <span class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  {{ note.category }}
                </span>
                <Pin v-if="note.is_pinned" class="h-3 w-3 text-foreground" />
              </div>
              <p class="mt-1 truncate font-heading text-sm font-semibold text-foreground">
                {{ note.title }}
              </p>
              <p class="mt-1 line-clamp-2 text-xs text-muted-foreground">
                {{ note.content_markdown || 'No content yet.' }}
              </p>
            </button>
          </li>

          <li
            v-if="filteredNotes.length === 0"
            class="rounded-xl border border-border bg-card p-6 text-center text-xs text-muted-foreground"
          >
            No matching notes found.
          </li>
        </ul>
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
            <button
              type="button"
              aria-label="Toggle pin"
              class="rounded-md border px-2 py-1.5 text-xs cursor-pointer"
              :class="isPinned ? 'border-foreground bg-accent text-foreground' : 'border-border text-muted-foreground'"
              @click="isPinned = !isPinned"
            >
              <Pin class="h-3.5 w-3.5" />
            </button>
            <button
              v-if="selectedId"
              type="button"
              aria-label="Delete note"
              class="rounded-md border border-border p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
              @click="handleDelete(selectedId)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <form class="space-y-3" @submit.prevent="handleSave">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              v-model="title"
              type="text"
              required
              placeholder="Note title (e.g., Fix CORS on Docker Vite)"
              class="sm:col-span-3 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground"
            />
            <select
              v-model="category"
              aria-label="Note category"
              class="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="bug">Bug</option>
              <option value="til">TIL</option>
              <option value="snippet">Snippet</option>
              <option value="architecture">Architecture</option>
            </select>
          </div>

          <textarea
            v-if="editorMode === 'write'"
            v-model="contentMarkdown"
            rows="12"
            placeholder="Write in Markdown... Use fenced code blocks like ```php or ```ts for Shiki highlighting."
            class="w-full rounded-lg border border-border bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground"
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
            <button
              type="submit"
              class="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer"
            >
              Save Note
            </button>
          </div>
        </form>
      </section>
    </div>
  </div>
</template>
