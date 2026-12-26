<script setup lang="ts">
import {
  Briefcase,
  Calendar,
  Check,
  Copy,
  Download,
  FileText,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import CountUp from '@/components/motion/CountUp.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import DatePicker from '@/components/shared/DatePicker.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type {
  LocalDevNote,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'
import { devNoteRepo, standupRepo, taskRepo, timeLogRepo } from '@/db/repositories'
import { formatDurationMinutes } from '@/lib/duration'
import {
  compileInternshipSummary,
  formatResumeBulletsForClipboard,
  type CompiledInternshipSummary,
} from '@/lib/internship-summary'
import { downloadFinalSummaryPdf } from '@/lib/reports'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

interface EditableBullet {
  id: string
  text: string
}

interface StoredSummaryDraft {
  startDate?: string
  endDate?: string
  overview: string
  resumeBullets: string[]
  skills: string[]
  notableLearnings: string
}

const DRAFT_STORAGE_KEY = 'keiro.final_summary_draft.v1'

const authStore = useAuthStore()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
const exporting = ref<boolean>(false)
const copiedBullets = ref<boolean>(false)
const hasCustomDraft = ref<boolean>(false)
const previewMode = ref<'resume' | 'pdf'>('resume')
let hydrating = false

const logs = ref<LocalTimeLog[]>([])
const standups = ref<LocalStandupEntry[]>([])
const tasks = ref<LocalTask[]>([])
const notes = ref<LocalDevNote[]>([])

// Editable fields
const startDate = ref<string>('')
const endDate = ref<string>('')
const overview = ref<string>('')
const resumeBullets = ref<EditableBullet[]>([])
const newBullet = ref<string>('')
const skills = ref<string[]>([])
const newSkill = ref<string>('')
const notableLearnings = ref<string>('')

const previewTabs: Array<{ value: 'resume' | 'pdf'; label: string }> = [
  { value: 'resume', label: 'Resume View' },
  { value: 'pdf', label: 'PDF Preview' },
]

const timezone = computed<string>(
  () => authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)
const todayStr = computed<string>(() => getWorkDateInTimezone(new Date(), timezone.value))

const profileMeta = computed(() => ({
  companyName: authStore.user?.internship_profile?.company_name ?? '',
  supervisorName: authStore.user?.internship_profile?.supervisor_name ?? '',
  roleTitle: authStore.user?.internship_profile?.role_title || 'Software Developer Intern',
  requiredMinutes: authStore.user?.internship_profile?.required_minutes ?? 30000,
  startDate: authStore.user?.internship_profile?.start_date ?? null,
}))

const compiled = computed<CompiledInternshipSummary>(() =>
  compileInternshipSummary({
    logs: logs.value,
    standups: standups.value,
    tasks: tasks.value,
    notes: notes.value,
    profile: profileMeta.value,
    todayDate: todayStr.value,
  }),
)

const totalLogsAndNotes = computed<number>(
  () => compiled.value.standupsCount + compiled.value.notesCount,
)

const standupNoteBreakdown = computed<string>(() => {
  const s = compiled.value.standupsCount
  const n = compiled.value.notesCount
  const standupLabel = s === 1 ? '1 standup' : `${s} standups`
  const noteLabel = n === 1 ? '1 note' : `${n} notes`
  return `${standupLabel} · ${noteLabel}`
})

const effectiveStartDate = computed<string>(() => startDate.value || compiled.value.startDate)
const effectiveEndDate = computed<string>(() => {
  const raw = endDate.value || compiled.value.endDate
  return raw < effectiveStartDate.value ? effectiveStartDate.value : raw
})

const coverageLabel = computed<string>(() => {
  const fmt = (iso: string): string => {
    const parsed = new Date(`${iso}T12:00:00Z`)
    if (Number.isNaN(parsed.getTime())) return iso
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  }
  if (effectiveStartDate.value === effectiveEndDate.value) {
    return fmt(effectiveStartDate.value)
  }
  return `${fmt(effectiveStartDate.value)} – ${fmt(effectiveEndDate.value)}`
})

const cleanBullets = computed<string[]>(() =>
  resumeBullets.value.map((item) => item.text.trim()).filter(Boolean),
)

function toEditableBullets(lines: string[]): EditableBullet[] {
  return lines.map((text) => ({
    id: crypto.randomUUID(),
    text,
  }))
}

function readStoredDraft(): StoredSummaryDraft | null {
  if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
    return null
  }
  const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSummaryDraft>
    if (
      typeof parsed.overview === 'string' &&
      Array.isArray(parsed.resumeBullets) &&
      Array.isArray(parsed.skills) &&
      typeof parsed.notableLearnings === 'string'
    ) {
      return {
        startDate: typeof parsed.startDate === 'string' ? parsed.startDate : undefined,
        endDate: typeof parsed.endDate === 'string' ? parsed.endDate : undefined,
        overview: parsed.overview,
        resumeBullets: parsed.resumeBullets.filter((v): v is string => typeof v === 'string'),
        skills: parsed.skills.filter((v): v is string => typeof v === 'string'),
        notableLearnings: parsed.notableLearnings,
      }
    }
    return null
  } catch {
    return null
  }
}

function snapshotCurrentDraft(): StoredSummaryDraft {
  return {
    startDate: startDate.value,
    endDate: endDate.value,
    overview: overview.value,
    resumeBullets: resumeBullets.value.map((b) => b.text),
    skills: [...skills.value],
    notableLearnings: notableLearnings.value,
  }
}

function writeStoredDraft(): void {
  if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') {
    return
  }
  localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(snapshotCurrentDraft()))
  hasCustomDraft.value = true
}

function clearStoredDraft(): void {
  if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
    localStorage.removeItem(DRAFT_STORAGE_KEY)
  }
  hasCustomDraft.value = false
}

async function applyDraftToEditor(draft: StoredSummaryDraft, markEdited: boolean): Promise<void> {
  hydrating = true
  startDate.value = draft.startDate || compiled.value.startDate
  endDate.value = draft.endDate || compiled.value.endDate
  overview.value = draft.overview
  resumeBullets.value = toEditableBullets(draft.resumeBullets)
  skills.value = [...draft.skills]
  notableLearnings.value = draft.notableLearnings
  hasCustomDraft.value = markEdited
  await nextTick()
  hydrating = false
}

async function hydrateEditorFromData(ignoreSavedDraft = false): Promise<void> {
  const saved = ignoreSavedDraft ? null : readStoredDraft()
  if (saved) {
    await applyDraftToEditor(saved, true)
    return
  }

  await applyDraftToEditor(
    {
      startDate: compiled.value.startDate,
      endDate: compiled.value.endDate,
      overview: compiled.value.overview,
      resumeBullets: [...compiled.value.resumeBullets],
      skills: [...compiled.value.skills],
      notableLearnings: compiled.value.notableLearnings,
    },
    false,
  )
}

async function handleRefreshFromData(): Promise<void> {
  const previousSnapshot = hasCustomDraft.value ? snapshotCurrentDraft() : null
  clearStoredDraft()
  await hydrateEditorFromData(true)

  toast.success('Refreshed summary from your latest records.', {
    id: 'summary-refresh',
    action: previousSnapshot
      ? {
          label: 'Undo',
          onClick: () => {
            void applyDraftToEditor(previousSnapshot, true).then(() => {
              writeStoredDraft()
              toast.success('Previous edits restored.', { id: 'summary-refresh' })
            })
          },
        }
      : undefined,
  })
}

function addBullet(): void {
  const trimmed = newBullet.value.trim()
  if (!trimmed) return
  resumeBullets.value = [...resumeBullets.value, { id: crypto.randomUUID(), text: trimmed }]
  newBullet.value = ''
}

function removeBullet(id: string): void {
  resumeBullets.value = resumeBullets.value.filter((item) => item.id !== id)
}

function updateBullet(id: string, value: string): void {
  resumeBullets.value = resumeBullets.value.map((item) =>
    item.id === id ? { ...item, text: value } : item,
  )
}

function addSkill(): void {
  const trimmed = newSkill.value.trim()
  if (!trimmed) return
  if (skills.value.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
    newSkill.value = ''
    return
  }
  skills.value = [...skills.value, trimmed]
  newSkill.value = ''
}

function removeSkill(index: number): void {
  skills.value = skills.value.filter((_, idx) => idx !== index)
}

async function handleCopyResumeBullets(): Promise<void> {
  const text = formatResumeBulletsForClipboard({
    roleTitle: profileMeta.value.roleTitle,
    companyName: profileMeta.value.companyName,
    startDate: effectiveStartDate.value,
    endDate: effectiveEndDate.value,
    bullets: cleanBullets.value,
    skills: skills.value,
  })

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Ignore restricted clipboard environments.
    }
  }

  copiedBullets.value = true
  toast.success('Resume bullets copied to clipboard.', { id: 'summary-copy' })
  window.setTimeout(() => {
    copiedBullets.value = false
  }, 1800)
}

async function handleDownloadPdf(): Promise<void> {
  if (!syncStore.isOnline) {
    toast.error('Connect to the internet to generate the PDF. You can still copy resume bullets offline.')
    return
  }

  exporting.value = true
  await syncStore.syncNow()

  const cleanSkills = skills.value.map((s) => s.trim()).filter(Boolean)

  const ok = await downloadFinalSummaryPdf({
    start_date: effectiveStartDate.value,
    end_date: effectiveEndDate.value,
    overview: overview.value.trim(),
    resume_bullets: cleanBullets.value,
    skills: cleanSkills,
    notable_learnings: notableLearnings.value.trim(),
  })

  exporting.value = false

  if (ok) {
    toast.success('Final Internship Summary PDF downloaded.')
  } else {
    toast.error('Unable to generate PDF right now. Try again in a moment.')
  }
}

watch(startDate, (nextStart) => {
  if (nextStart && endDate.value && endDate.value < nextStart) {
    endDate.value = nextStart
  }
})

watch(
  [startDate, endDate, overview, resumeBullets, skills, notableLearnings],
  () => {
    if (hydrating || loading.value) return
    writeStoredDraft()
  },
  { deep: true },
)

async function loadData(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  const [l, s, t, n] = await Promise.all([
    timeLogRepo.listActive(),
    standupRepo.listActive(),
    taskRepo.listActive(),
    devNoteRepo.listActive(),
  ])
  logs.value = l
  standups.value = s
  tasks.value = t
  notes.value = n
  loading.value = false
  await hydrateEditorFromData(false)
}

onMounted(() => {
  void loadData(true)
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Internship Summary"
      subtitle="Turn your logged hours, finished tasks, and notes into resume bullets and a printable final report."
    >
      <template #actions>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="cursor-pointer active:scale-[0.98]"
          @click="handleCopyResumeBullets"
        >
          <Check v-if="copiedBullets" class="h-3.5 w-3.5 text-status-synced" />
          <Copy v-else class="h-3.5 w-3.5" />
          {{ copiedBullets ? 'Copied!' : 'Copy Resume Bullets' }}
        </Button>

        <Button
          type="button"
          size="sm"
          :disabled="exporting"
          class="cursor-pointer active:scale-[0.98]"
          @click="handleDownloadPdf"
        >
          <Download class="h-3.5 w-3.5" />
          {{ exporting ? 'Generating PDF...' : 'Download Final PDF' }}
        </Button>
      </template>
    </PageHeader>

    <!-- Exact-Position Loading Skeleton -->
    <template v-if="loading">
      <section class="rounded-xl border border-border bg-card p-5 space-y-4" aria-label="Loading internship summary stats">
        <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div v-for="idx in 4" :key="idx" class="space-y-1.5">
            <Skeleton class="h-3 w-20" />
            <Skeleton class="h-6 w-24" />
            <Skeleton class="h-3 w-28" />
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
          <Skeleton class="h-8 w-64 rounded-md" />
          <Skeleton class="h-7 w-32 rounded-md" />
        </div>
      </section>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section class="lg:col-span-7 rounded-xl border border-border bg-card p-5 space-y-5">
          <Skeleton class="h-4 w-36" />
          <Skeleton class="h-24 w-full rounded-md" />
          <Skeleton class="h-4 w-44" />
          <div class="space-y-2">
            <Skeleton v-for="idx in 3" :key="idx" class="h-9 w-full rounded-md" />
          </div>
          <Skeleton class="h-4 w-32" />
          <div class="flex flex-wrap gap-2">
            <Skeleton v-for="idx in 5" :key="idx" class="h-6 w-20 rounded-md" />
          </div>
        </section>

        <section class="lg:col-span-5 rounded-xl border border-border bg-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <Skeleton class="h-4 w-28" />
            <Skeleton class="h-7 w-40 rounded-md" />
          </div>
          <Skeleton class="h-80 w-full rounded-lg" />
        </section>
      </div>
    </template>

    <!-- Hydrated Internship Summary & Resume Builder -->
    <template v-else>
      <!-- Cumulative Summary Strip + Editable Coverage Period -->
      <SpotlightCard class="bg-gradient-to-t from-card via-card to-card/60">
        <div class="p-5 space-y-4">
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:divide-x sm:divide-border/70">
            <div class="space-y-0.5 sm:pr-4">
              <p class="text-xs text-muted-foreground">Hours Completed</p>
              <p class="font-mono text-lg font-semibold text-foreground tabular-nums">
                <CountUp :to="compiled.totalMinutes" :formatter="formatDurationMinutes" />
              </p>
              <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
                {{ compiled.completionPercent }}% of {{ formatDurationMinutes(compiled.requiredMinutes) }}
              </p>
            </div>

            <div class="space-y-0.5 sm:px-4">
              <p class="text-xs text-muted-foreground">Days Worked</p>
              <p class="font-mono text-lg font-semibold text-foreground tabular-nums">
                <CountUp :to="compiled.daysWorked" />
              </p>
              <p class="text-[11px] text-muted-foreground">
                {{ compiled.shiftsCount === 1 ? '1 shift logged' : `${compiled.shiftsCount} shifts logged` }}
              </p>
            </div>

            <div class="space-y-0.5 sm:px-4">
              <p class="text-xs text-muted-foreground">Tasks Finished</p>
              <p class="font-mono text-lg font-semibold text-foreground tabular-nums">
                <CountUp :to="compiled.completedTasksCount" />
              </p>
              <p class="text-[11px] text-muted-foreground">Marked Done on board</p>
            </div>

            <div class="space-y-0.5 sm:pl-4">
              <p class="text-xs text-muted-foreground">Standups &amp; Notes</p>
              <p class="font-mono text-lg font-semibold text-foreground tabular-nums">
                <CountUp :to="totalLogsAndNotes" />
              </p>
              <p class="text-[11px] text-muted-foreground">
                {{ standupNoteBreakdown }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar class="h-3.5 w-3.5" />
                Period:
              </span>
              <div class="w-[148px]">
                <DatePicker
                  v-model="startDate"
                  aria-label="Internship start date"
                  placeholder="Start date"
                />
              </div>
              <span class="text-xs text-muted-foreground">to</span>
              <div class="w-[148px]">
                <DatePicker
                  v-model="endDate"
                  aria-label="Internship end date"
                  placeholder="End date"
                />
              </div>
              <Badge v-if="hasCustomDraft" variant="secondary" class="text-[10px]">
                Edited draft saved
              </Badge>
            </div>

            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  class="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  @click="handleRefreshFromData"
                >
                  <RotateCcw class="h-3 w-3" />
                  Refresh from Data
                </Button>
              </TooltipTrigger>
              <TooltipContent class="text-xs">
                Re-compile overview, resume bullets, and skills from your latest records
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </SpotlightCard>

      <!-- 2-Column Workspace: Flat Editor (Left) + Sticky Live Preview (Right) -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <!-- Left Column: Editable Summary & Resume Content -->
        <SpotlightCard class="lg:col-span-7">
          <div class="p-5 space-y-6">
            <!-- 1. Overview -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <Label for="summary-overview" class="font-heading text-sm font-semibold text-foreground">
                  Internship Overview
                </Label>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:border-border-hover hover:text-foreground cursor-pointer"
                  @click="previewMode = 'pdf'"
                >
                  Final PDF
                </button>
              </div>
              <Textarea
                id="summary-overview"
                v-model="overview"
                rows="3"
                placeholder="Summarize your role, main responsibilities, and overall impact..."
                class="bg-background text-sm leading-relaxed"
              />
            </div>

            <!-- 2. Resume & Accomplishment Bullets -->
            <div class="space-y-3 border-t border-border/70 pt-5">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h2 class="font-heading text-sm font-semibold text-foreground">
                    Resume &amp; Accomplishment Bullets
                  </h2>
                  <p class="text-xs text-muted-foreground">
                    Auto-pulled from completed tasks, shift notes, and standups — edit freely.
                  </p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    class="inline-flex items-center rounded-md border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:border-border-hover hover:text-foreground cursor-pointer"
                    @click="previewMode = 'resume'"
                  >
                    Resume + PDF
                  </button>
                  <Badge variant="secondary" class="font-mono text-[11px] tabular-nums">
                    {{ resumeBullets.length }}
                  </Badge>
                </div>
              </div>

              <div v-auto-animate="{ duration: 200, easing: 'ease-out' }" class="space-y-2">
                <div
                  v-for="(bullet, idx) in resumeBullets"
                  :key="bullet.id"
                  class="flex items-center gap-2"
                >
                  <span class="font-mono text-xs text-muted-foreground select-none">•</span>
                  <Input
                    :model-value="bullet.text"
                    type="text"
                    :aria-label="`Resume bullet ${idx + 1}`"
                    class="h-8 flex-1 bg-background text-xs"
                    @update:model-value="(val) => updateBullet(bullet.id, String(val))"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    :aria-label="`Remove bullet ${idx + 1}`"
                    class="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive cursor-pointer"
                    @click="removeBullet(bullet.id)"
                  >
                    <X class="h-3.5 w-3.5" />
                  </Button>
                </div>

                <p
                  v-if="resumeBullets.length === 0"
                  class="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground"
                >
                  No bullets yet. Add an accomplishment below or complete tasks on your board.
                </p>
              </div>

              <form class="flex items-center gap-2 pt-1" @submit.prevent="addBullet">
                <Input
                  v-model="newBullet"
                  type="text"
                  placeholder="Add an accomplishment..."
                  class="h-8 flex-1 bg-background text-xs"
                />
                <Button type="submit" variant="outline" size="sm" class="h-8 shrink-0 text-xs cursor-pointer">
                  <Plus class="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>
            </div>

            <!-- 3. Skills & Tools Practiced -->
            <div class="space-y-3 border-t border-border/70 pt-5">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h2 class="font-heading text-sm font-semibold text-foreground">
                    Skills &amp; Tools Practiced
                  </h2>
                  <p class="text-xs text-muted-foreground">
                    Detected from your notes and tasks — add or remove any skill.
                  </p>
                </div>
                <button
                  type="button"
                  class="inline-flex shrink-0 items-center rounded-md border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:border-border-hover hover:text-foreground cursor-pointer"
                  @click="previewMode = 'resume'"
                >
                  Resume + PDF
                </button>
              </div>

              <div v-auto-animate="{ duration: 180, easing: 'ease-out' }" class="flex flex-wrap gap-1.5">
                <Badge
                  v-for="(skill, idx) in skills"
                  :key="skill"
                  variant="secondary"
                  class="gap-1.5 py-1 pr-1.5 pl-2.5 font-mono text-[11px]"
                >
                  {{ skill }}
                  <button
                    type="button"
                    :aria-label="`Remove skill ${skill}`"
                    class="rounded-sm text-muted-foreground hover:text-foreground cursor-pointer"
                    @click="removeSkill(idx)"
                  >
                    <X class="h-3 w-3" />
                  </button>
                </Badge>

                <span v-if="skills.length === 0" class="text-xs text-muted-foreground">
                  No skills added yet.
                </span>
              </div>

              <form class="flex items-center gap-2" @submit.prevent="addSkill">
                <Input
                  v-model="newSkill"
                  type="text"
                  placeholder="Add a skill (e.g., Laravel, Vue, SQL)..."
                  class="h-8 flex-1 bg-background text-xs"
                />
                <Button type="submit" variant="outline" size="sm" class="h-8 shrink-0 text-xs cursor-pointer">
                  <Plus class="h-3.5 w-3.5" />
                  Add Skill
                </Button>
              </form>
            </div>

            <!-- 4. Key Learnings & Reflection -->
            <div class="space-y-2 border-t border-border/70 pt-5">
              <div class="flex items-center justify-between gap-2">
                <Label for="summary-learnings" class="font-heading text-sm font-semibold text-foreground">
                  Key Learnings &amp; Reflection
                </Label>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:border-border-hover hover:text-foreground cursor-pointer"
                  @click="previewMode = 'pdf'"
                >
                  Final PDF
                </button>
              </div>
              <Textarea
                id="summary-learnings"
                v-model="notableLearnings"
                rows="4"
                placeholder="What technical or team lessons stood out most during your internship?"
                class="bg-background text-sm leading-relaxed"
              />
            </div>
          </div>
        </SpotlightCard>

        <!-- Right Column: Sticky Live Resume & PDF Preview -->
        <SpotlightCard class="lg:col-span-5 lg:sticky lg:top-20">
          <div class="p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
              <div class="flex items-center gap-1.5">
                <Sparkles class="h-4 w-4 text-muted-foreground" />
                <h2 class="font-heading text-sm font-semibold">Live Preview</h2>
              </div>

              <div
                class="inline-flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5"
                role="tablist"
                aria-label="Summary preview mode"
              >
                <button
                  v-for="tab in previewTabs"
                  :key="tab.value"
                  type="button"
                  role="tab"
                  :aria-selected="previewMode === tab.value"
                  class="relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
                  :class="
                    previewMode === tab.value
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  "
                  @click="previewMode = tab.value"
                >
                  <motion.span
                    v-if="previewMode === tab.value"
                    layout-id="keiro-summary-preview-pill"
                    :transition="{ type: 'spring', stiffness: 450, damping: 34 }"
                    class="absolute inset-0 rounded-md bg-accent"
                  />
                  <span class="relative z-10">{{ tab.label }}</span>
                </button>
              </div>
            </div>

            <ScrollArea
              type="auto"
              class="h-[min(520px,calc(100vh-220px))] w-full rounded-lg border border-border bg-background/85"
            >
              <Transition name="keiro-page" mode="out-in">
                <!-- Resume Experience Block Preview -->
                <div
                  v-if="previewMode === 'resume'"
                  key="resume"
                  class="space-y-4 p-4"
                >
                  <div class="flex items-start justify-between gap-2 border-b border-border/70 pb-3">
                    <div class="space-y-0.5">
                      <p class="flex items-center gap-1.5 font-heading text-sm font-semibold text-foreground">
                        <Briefcase class="h-3.5 w-3.5 text-muted-foreground" />
                        {{ profileMeta.roleTitle }}
                      </p>
                      <p class="text-xs text-muted-foreground">
                        {{ profileMeta.companyName || 'Your Company (set in Settings)' }}
                      </p>
                    </div>
                    <span class="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                      {{ formatDurationMinutes(compiled.totalMinutes) }}
                    </span>
                  </div>

                  <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {{ coverageLabel }}
                  </p>

                  <ul v-if="cleanBullets.length > 0" class="space-y-2 text-xs leading-relaxed text-foreground/90">
                    <li
                      v-for="(bullet, idx) in cleanBullets"
                      :key="`prev-b-${idx}`"
                      class="flex items-start gap-2"
                    >
                      <span class="mt-0.5 font-mono text-muted-foreground">•</span>
                      <span>{{ bullet }}</span>
                    </li>
                  </ul>
                  <p v-else class="text-xs text-muted-foreground">
                    Add bullets on the left to build your resume experience block.
                  </p>

                  <div v-if="skills.length > 0" class="border-t border-border/70 pt-3">
                    <p class="text-[11px] font-medium text-muted-foreground">Skills</p>
                    <p class="mt-1 font-mono text-[11px] leading-relaxed text-foreground/85">
                      {{ skills.join(' · ') }}
                    </p>
                  </div>
                </div>

                <!-- Printable Final PDF Document Preview -->
                <div
                  v-else
                  key="pdf"
                  class="space-y-4 p-4 text-xs"
                >
                  <div class="border-b-2 border-foreground/70 pb-2.5">
                    <p class="flex items-center gap-1.5 font-heading text-sm font-semibold text-foreground">
                      <FileText class="h-3.5 w-3.5 text-muted-foreground" />
                      Final Internship Summary Report
                    </p>
                    <p class="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                      {{ authStore.user?.name || 'Intern' }} · {{ coverageLabel }}
                    </p>
                  </div>

                  <div class="grid grid-cols-2 gap-2 rounded-md border border-border/80 bg-card/60 p-2.5 font-mono text-[11px] tabular-nums">
                    <div>
                      <span class="block font-sans text-[10px] text-muted-foreground">Total Hours</span>
                      <strong class="text-foreground">{{ formatDurationMinutes(compiled.totalMinutes) }}</strong>
                    </div>
                    <div>
                      <span class="block font-sans text-[10px] text-muted-foreground">Tasks Completed</span>
                      <strong class="text-foreground">{{ compiled.completedTasksCount }}</strong>
                    </div>
                  </div>

                  <div class="space-y-1">
                    <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Overview
                    </p>
                    <p class="whitespace-pre-line leading-relaxed text-foreground/90">
                      {{ overview || 'No overview written yet.' }}
                    </p>
                  </div>

                  <div class="space-y-1">
                    <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Highlights
                    </p>
                    <ul v-if="cleanBullets.length > 0" class="space-y-1 text-foreground/90">
                      <li
                        v-for="(bullet, idx) in cleanBullets.slice(0, 6)"
                        :key="`pdf-b-${idx}`"
                        class="flex items-start gap-1.5"
                      >
                        <span class="text-muted-foreground">•</span>
                        <span>{{ bullet }}</span>
                      </li>
                    </ul>
                    <p v-else class="text-muted-foreground">None listed.</p>
                  </div>

                  <div class="space-y-1">
                    <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Key Learnings
                    </p>
                    <p class="whitespace-pre-line leading-relaxed text-foreground/85">
                      {{ notableLearnings || '—' }}
                    </p>
                  </div>

                  <div class="grid grid-cols-2 gap-4 border-t border-border/70 pt-5 text-[10px] text-muted-foreground">
                    <div>
                      <div class="border-t border-foreground/50 pt-1 font-medium text-foreground">
                        {{ authStore.user?.name || 'Student Intern' }}
                      </div>
                      <span>Student Intern</span>
                    </div>
                    <div>
                      <div class="border-t border-foreground/50 pt-1 font-medium text-foreground">
                        {{ profileMeta.supervisorName || 'Supervisor Signature' }}
                      </div>
                      <span>Immediate Supervisor</span>
                    </div>
                  </div>
                </div>
              </Transition>
            </ScrollArea>
          </div>
        </SpotlightCard>
      </div>
    </template>
  </BlurFade>
</template>
