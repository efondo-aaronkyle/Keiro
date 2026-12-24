<script setup lang="ts">
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Info,
  Plus,
  RotateCcw,
  X,
} from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { LocalDevNote, LocalStandupEntry, LocalTimeLog } from '@/db/keiro-db'
import { devNoteRepo, standupRepo, timeLogRepo } from '@/db/repositories'
import { formatDurationMinutes } from '@/lib/duration'
import { downloadWeeklyReportPdf } from '@/lib/reports'
import {
  compileWeeklyDraft,
  formatWeeklyReportPlainText,
  getWeekBounds,
  shiftWeek,
  type CompiledWeeklyDraft,
} from '@/lib/weekly-report'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

interface StoredWeeklyDraft {
  executiveSummary: string
  accomplishments: string[]
  challenges: string
  nextWeekPlan: string
}

const DRAFT_PREFIX = 'keiro.weekly_draft.'

const authStore = useAuthStore()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
const exporting = ref<boolean>(false)
const copied = ref<boolean>(false)
const hasCustomDraft = ref<boolean>(false)
let hydratingWeek = false

const logs = ref<LocalTimeLog[]>([])
const standups = ref<LocalStandupEntry[]>([])
const notes = ref<LocalDevNote[]>([])

const timezone = computed<string>(
  () => authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)
const todayStr = computed<string>(() => getWorkDateInTimezone(new Date(), timezone.value))
const currentWeekBounds = computed(() => getWeekBounds(todayStr.value))

// Selected week anchor (any date inside the week)
const anchorDate = ref<string>(todayStr.value)
const selectedWeek = computed(() => getWeekBounds(anchorDate.value))
const isCurrentWeek = computed<boolean>(() => selectedWeek.value.from === currentWeekBounds.value.from)
const isAtOrAfterCurrentWeek = computed<boolean>(
  () => selectedWeek.value.from >= currentWeekBounds.value.from,
)

// Auto-compiled metrics & daily rows for selected week
const compiled = computed<CompiledWeeklyDraft>(() =>
  compileWeeklyDraft(
    logs.value,
    standups.value,
    notes.value,
    selectedWeek.value.from,
    selectedWeek.value.to,
  ),
)

const isEmptyWeek = computed<boolean>(
  () => compiled.value.totalMinutes === 0 && compiled.value.standupsCount === 0,
)

// Editable report fields (pre-populated from saved local draft or compiled week)
const executiveSummary = ref<string>('')
const accomplishments = ref<string[]>([])
const newAccomplishment = ref<string>('')
const challenges = ref<string>('')
const nextWeekPlan = ref<string>('')

function draftStorageKey(weekFrom: string): string {
  return `${DRAFT_PREFIX}${weekFrom}`
}

function readStoredDraft(weekFrom: string): StoredWeeklyDraft | null {
  if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
    return null
  }
  const raw = localStorage.getItem(draftStorageKey(weekFrom))
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<StoredWeeklyDraft>
    if (
      typeof parsed.executiveSummary === 'string' &&
      Array.isArray(parsed.accomplishments) &&
      typeof parsed.challenges === 'string' &&
      typeof parsed.nextWeekPlan === 'string'
    ) {
      return {
        executiveSummary: parsed.executiveSummary,
        accomplishments: parsed.accomplishments.filter((v): v is string => typeof v === 'string'),
        challenges: parsed.challenges,
        nextWeekPlan: parsed.nextWeekPlan,
      }
    }
    return null
  } catch {
    return null
  }
}

function writeStoredDraft(weekFrom: string): void {
  if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') {
    return
  }
  const payload: StoredWeeklyDraft = {
    executiveSummary: executiveSummary.value,
    accomplishments: accomplishments.value,
    challenges: challenges.value,
    nextWeekPlan: nextWeekPlan.value,
  }
  localStorage.setItem(draftStorageKey(weekFrom), JSON.stringify(payload))
  hasCustomDraft.value = true
}

function clearStoredDraft(weekFrom: string): void {
  if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
    localStorage.removeItem(draftStorageKey(weekFrom))
  }
  hasCustomDraft.value = false
}

function hydrateSelectedWeek(): void {
  hydratingWeek = true
  const saved = readStoredDraft(selectedWeek.value.from)
  if (saved) {
    executiveSummary.value = saved.executiveSummary
    accomplishments.value = [...saved.accomplishments]
    challenges.value = saved.challenges
    nextWeekPlan.value = saved.nextWeekPlan
    hasCustomDraft.value = true
  } else {
    const draft = compiled.value
    executiveSummary.value = draft.executiveSummary
    accomplishments.value = [...draft.keyAccomplishments]
    challenges.value = draft.challenges
    nextWeekPlan.value = draft.nextWeekPlan
    hasCustomDraft.value = false
  }
  hydratingWeek = false
}

function handleAutoFillFromLogs(): void {
  hydratingWeek = true
  clearStoredDraft(selectedWeek.value.from)
  const draft = compiled.value
  executiveSummary.value = draft.executiveSummary
  accomplishments.value = [...draft.keyAccomplishments]
  challenges.value = draft.challenges
  nextWeekPlan.value = draft.nextWeekPlan
  hydratingWeek = false
  toast.success("Filled from this week's shifts and standups.")
}

function goPrevWeek(): void {
  anchorDate.value = shiftWeek(selectedWeek.value.from, -1).from
}

function goNextWeek(): void {
  if (isAtOrAfterCurrentWeek.value) return
  anchorDate.value = shiftWeek(selectedWeek.value.from, 1).from
}

function goThisWeek(): void {
  anchorDate.value = todayStr.value
}

function addAccomplishment(): void {
  const trimmed = newAccomplishment.value.trim()
  if (!trimmed) return
  accomplishments.value = [...accomplishments.value, trimmed]
  newAccomplishment.value = ''
}

function removeAccomplishment(index: number): void {
  accomplishments.value = accomplishments.value.filter((_, idx) => idx !== index)
}

function updateAccomplishment(index: number, value: string): void {
  accomplishments.value = accomplishments.value.map((item, idx) => (idx === index ? value : item))
}

async function handleCopyText(): Promise<void> {
  const text = formatWeeklyReportPlainText({
    internName: authStore.user?.name ?? 'Intern',
    companyName: authStore.user?.internship_profile?.company_name ?? '',
    weekLabel: selectedWeek.value.label,
    totalMinutes: compiled.value.totalMinutes,
    daysWorked: compiled.value.daysWorked,
    executiveSummary: executiveSummary.value,
    keyAccomplishments: accomplishments.value.map((i) => i.trim()).filter(Boolean),
    challenges: challenges.value,
    nextWeekPlan: nextWeekPlan.value,
  })
  await navigator.clipboard.writeText(text)
  copied.value = true
  toast.success('Weekly report copied to clipboard.')
  setTimeout(() => {
    copied.value = false
  }, 1600)
}

async function handleDownloadPdf(): Promise<void> {
  if (!syncStore.isOnline) {
    toast.error('Connect to the internet to download your printable PDF. You can still use Copy Text offline.')
    return
  }

  exporting.value = true
  await syncStore.syncNow()

  const ok = await downloadWeeklyReportPdf({
    from: selectedWeek.value.from,
    to: selectedWeek.value.to,
    week_label: `Week of ${selectedWeek.value.label}`,
    executive_summary: executiveSummary.value.trim(),
    key_accomplishments: accomplishments.value.map((item) => item.trim()).filter(Boolean),
    challenges: challenges.value.trim(),
    next_week_plan: nextWeekPlan.value.trim(),
  })

  exporting.value = false

  if (ok) {
    toast.success('Weekly Accomplishment Report PDF downloaded.')
  } else {
    toast.error('Unable to generate PDF right now.')
  }
}

async function loadData(): Promise<void> {
  loading.value = true
  const [l, s, n] = await Promise.all([
    timeLogRepo.listActive(),
    standupRepo.listActive(),
    devNoteRepo.listActive(),
  ])
  logs.value = l
  standups.value = s
  notes.value = n
  hydrateSelectedWeek()
  loading.value = false
}

watch(
  () => selectedWeek.value.from,
  () => {
    if (!loading.value) {
      hydrateSelectedWeek()
    }
  },
)

watch([executiveSummary, accomplishments, challenges, nextWeekPlan], () => {
  if (!loading.value && !hydratingWeek) {
    writeStoredDraft(selectedWeek.value.from)
  }
})

onMounted(() => {
  void loadData()
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Weekly Report"
      subtitle="Review your week's work, edit your highlights, and download a printable PDF for your supervisor."
    >
      <template #actions>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="cursor-pointer"
              @click="handleCopyText"
            >
              <Check v-if="copied" class="h-3.5 w-3.5 text-status-synced" />
              <Copy v-else class="h-3.5 w-3.5" />
              {{ copied ? 'Copied' : 'Copy Text' }}
            </Button>
          </TooltipTrigger>
          <TooltipContent class="text-xs">Copy formatted report (works offline)</TooltipContent>
        </Tooltip>

        <Button
          type="button"
          size="sm"
          :disabled="exporting || loading"
          class="cursor-pointer active:scale-[0.98]"
          @click="handleDownloadPdf"
        >
          <Download class="h-3.5 w-3.5" />
          {{ exporting ? 'Generating...' : 'Download PDF' }}
        </Button>
      </template>
    </PageHeader>

    <!-- Week Picker & Live Stats Strip -->
    <section
      v-if="loading"
      class="rounded-xl border border-border bg-card p-5 space-y-4"
      aria-label="Loading weekly report"
    >
      <div class="flex items-center justify-between gap-3">
        <Skeleton class="h-9 w-64 rounded-md" />
        <Skeleton class="h-8 w-36 rounded-md" />
      </div>
      <div class="grid grid-cols-2 gap-4 border-t border-border/70 pt-3.5 sm:grid-cols-4">
        <div v-for="idx in 4" :key="idx" class="space-y-1.5">
          <Skeleton class="h-3 w-20" />
          <Skeleton class="h-5 w-16" />
        </div>
      </div>
    </section>

    <SpotlightCard v-else class="bg-gradient-to-t from-card via-card to-card/60">
      <div class="p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
              <Tooltip>
                <TooltipTrigger as-child>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Previous week"
                    class="h-7 w-7 cursor-pointer"
                    @click="goPrevWeek"
                  >
                    <ChevronLeft class="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent class="text-xs">Previous week</TooltipContent>
              </Tooltip>

              <span class="px-2.5 font-mono text-xs font-medium text-foreground tabular-nums">
                {{ selectedWeek.label }}
              </span>

              <Tooltip>
                <TooltipTrigger as-child>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Next week"
                    :disabled="isAtOrAfterCurrentWeek"
                    class="h-7 w-7 cursor-pointer"
                    @click="goNextWeek"
                  >
                    <ChevronRight class="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent class="text-xs">
                  {{ isAtOrAfterCurrentWeek ? 'Already on this week' : 'Next week' }}
                </TooltipContent>
              </Tooltip>
            </div>

            <Badge v-if="isCurrentWeek" variant="secondary" class="font-mono text-[10px]">
              This Week
            </Badge>
            <Button
              v-else
              type="button"
              variant="outline"
              size="sm"
              class="h-8 px-2.5 text-xs cursor-pointer"
              @click="goThisWeek"
            >
              This Week
            </Button>
          </div>

          <div class="flex items-center gap-2">
            <span class="hidden sm:inline text-xs text-muted-foreground">Pick a date:</span>
            <DatePicker
              v-model="anchorDate"
              aria-label="Pick a date"
              class="h-8 w-auto min-w-[148px]"
            />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 border-t border-border/70 pt-3.5 sm:grid-cols-4">
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Hours This Week</p>
            <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
              <CountUp :to="compiled.totalMinutes" :formatter="formatDurationMinutes" />
            </p>
          </div>
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Days Worked</p>
            <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
              <CountUp :to="compiled.daysWorked" />
              <span class="ml-1 text-xs font-normal text-muted-foreground">
                {{ compiled.daysWorked === 1 ? 'day' : 'days' }}
              </span>
            </p>
          </div>
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Standups Logged</p>
            <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
              <CountUp :to="compiled.standupsCount" />
            </p>
          </div>
          <div class="space-y-0.5">
            <p class="text-[11px] text-muted-foreground">Notes Updated</p>
            <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
              <CountUp :to="compiled.notesCount" />
            </p>
          </div>
        </div>
      </div>
    </SpotlightCard>

    <!-- 2-Column Skeleton -->
    <div v-if="loading" class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div class="lg:col-span-7 rounded-xl border border-border bg-card p-5 space-y-4">
        <Skeleton class="h-4 w-40" />
        <Skeleton class="h-24 w-full rounded-md" />
        <Skeleton class="h-28 w-full rounded-md" />
        <Skeleton class="h-20 w-full rounded-md" />
      </div>
      <div class="lg:col-span-5 rounded-xl border border-border bg-card p-5 space-y-4">
        <Skeleton class="h-4 w-36" />
        <Skeleton class="h-72 w-full rounded-lg" />
      </div>
    </div>

    <!-- Editable Weekly Report + Live A4 Document Preview with smooth week transition -->
    <Transition v-else name="keiro-page" mode="out-in">
      <div :key="selectedWeek.from" class="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <!-- Left: Editable Sections -->
        <section class="lg:col-span-7 rounded-xl border border-border bg-card p-5 space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2">
                <h2 class="font-heading text-sm font-semibold">Report Content</h2>
                <Badge
                  v-if="hasCustomDraft"
                  variant="outline"
                  class="px-1.5 py-0 font-mono text-[10px] text-muted-foreground"
                >
                  Draft saved
                </Badge>
              </div>
              <p class="text-xs text-muted-foreground">
                Pre-filled from your shifts and standups. Your edits save automatically.
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  @click="handleAutoFillFromLogs"
                >
                  <RotateCcw class="h-3.5 w-3.5" />
                  Auto-Fill from Logs
                </Button>
              </TooltipTrigger>
              <TooltipContent class="text-xs">
                Refill all fields using this week's saved shifts &amp; standups
              </TooltipContent>
            </Tooltip>
          </div>

          <!-- Calm notice when viewing a week with zero recorded shifts/standups -->
          <div
            v-if="isEmptyWeek"
            class="flex items-start gap-2.5 rounded-lg border border-border bg-background/70 px-3.5 py-2.5 text-xs text-muted-foreground"
          >
            <Info class="mt-0.5 size-3.5 shrink-0" />
            <span>
              No shifts or standups logged for this week — you can still write and download a custom report below.
            </span>
          </div>

          <!-- Weekly Summary -->
          <div class="space-y-1.5">
            <Label for="wr-summary" class="text-xs text-muted-foreground">Weekly Summary</Label>
            <Textarea
              id="wr-summary"
              v-model="executiveSummary"
              rows="3"
              placeholder="Brief overview of your main focus and progress this week..."
              class="bg-background text-sm"
            />
          </div>

          <!-- Key Accomplishments Checklist -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="wr-new-item" class="text-xs text-muted-foreground">Key Accomplishments</Label>
              <span class="font-mono text-[11px] text-muted-foreground tabular-nums">
                {{ accomplishments.length }} {{ accomplishments.length === 1 ? 'item' : 'items' }}
              </span>
            </div>

            <ul v-auto-animate="{ duration: 200, easing: 'ease-out' }" class="space-y-2">
              <li
                v-for="(item, index) in accomplishments"
                :key="`acc-${index}`"
                class="flex items-center gap-2"
              >
                <Input
                  :model-value="item"
                  type="text"
                  :aria-label="`Accomplishment ${index + 1}`"
                  class="h-8 flex-1 bg-background text-xs"
                  @update:model-value="(val) => updateAccomplishment(index, String(val))"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove accomplishment"
                  class="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                  @click="removeAccomplishment(index)"
                >
                  <X class="h-3.5 w-3.5" />
                </Button>
              </li>
            </ul>

            <form class="flex items-center gap-2" @submit.prevent="addAccomplishment">
              <Input
                id="wr-new-item"
                v-model="newAccomplishment"
                type="text"
                placeholder="Add an accomplishment and press Enter..."
                class="h-8 flex-1 bg-background text-xs"
              />
              <Button type="submit" variant="outline" size="sm" class="h-8 px-2.5 text-xs cursor-pointer">
                <Plus class="h-3.5 w-3.5" />
                Add
              </Button>
            </form>
          </div>

          <!-- Challenges & Next Week Plan -->
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <Label for="wr-challenges" class="text-xs text-muted-foreground">Challenges &amp; Learnings</Label>
                <span class="text-[11px] text-muted-foreground/70">Optional</span>
              </div>
              <Textarea
                id="wr-challenges"
                v-model="challenges"
                rows="3"
                placeholder="Blockers solved or key lessons learned this week..."
                class="bg-background text-sm"
              />
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <Label for="wr-next" class="text-xs text-muted-foreground">Plan for Next Week</Label>
                <span class="text-[11px] text-muted-foreground/70">Optional</span>
              </div>
              <Textarea
                id="wr-next"
                v-model="nextWeekPlan"
                rows="3"
                placeholder="Upcoming tasks or goals for next week..."
                class="bg-background text-sm"
              />
            </div>
          </div>
        </section>

        <!-- Right: Live Printable A4 Document Preview (1-to-1 WYSIWYG with PDF) -->
        <div class="lg:col-span-5">
          <SpotlightCard class="bg-gradient-to-t from-card via-card to-card/60 lg:sticky lg:top-20">
            <div class="p-5 space-y-4">
              <div class="flex items-center justify-between gap-2">
                <h2 class="flex items-center gap-2 font-heading text-sm font-semibold">
                  <FileText class="size-4 text-muted-foreground" />
                  PDF Document Preview
                </h2>
                <Badge variant="secondary" class="font-mono text-[10px]">A4 Portrait</Badge>
              </div>

              <!-- Monochrome Miniature Document Sheet -->
              <div class="rounded-lg border border-border bg-background p-4 space-y-3.5 text-xs">
                <div class="border-b border-border pb-2.5 space-y-0.5">
                  <p class="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Weekly Accomplishment Report
                  </p>
                  <p class="font-heading text-sm font-semibold text-foreground truncate">
                    {{ authStore.user?.internship_profile?.company_name || 'Your Company Name' }}
                  </p>
                  <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {{ selectedWeek.label }} · {{ formatDurationMinutes(compiled.totalMinutes) }}
                  </p>
                </div>

                <div class="space-y-1">
                  <p class="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Summary
                  </p>
                  <p
                    v-if="executiveSummary.trim()"
                    class="whitespace-pre-line text-foreground leading-relaxed line-clamp-4"
                  >
                    {{ executiveSummary.trim() }}
                  </p>
                  <p v-else class="text-muted-foreground">No summary written yet.</p>
                </div>

                <div class="space-y-1">
                  <p class="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Key Accomplishments
                  </p>
                  <ul v-if="accomplishments.length > 0" class="list-disc space-y-1 pl-4 text-foreground">
                    <li v-for="(item, idx) in accomplishments.slice(0, 5)" :key="`prev-${idx}`" class="truncate">
                      {{ item }}
                    </li>
                    <li v-if="accomplishments.length > 5" class="list-none -ml-4 font-mono text-[10px] text-muted-foreground">
                      + {{ accomplishments.length - 5 }} more in PDF
                    </li>
                  </ul>
                  <p v-else class="text-muted-foreground">No items listed yet.</p>
                </div>

                <div class="space-y-1">
                  <p class="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Daily Activity ({{ compiled.dailyRows.length }})
                  </p>
                  <div v-if="compiled.dailyRows.length > 0" class="space-y-1">
                    <div
                      v-for="row in compiled.dailyRows.slice(0, 4)"
                      :key="row.date"
                      class="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums"
                    >
                      <span class="text-muted-foreground">{{ row.date }} ({{ row.weekday }})</span>
                      <span class="font-medium text-foreground">{{ row.hoursFormatted }}</span>
                    </div>
                  </div>
                  <p v-else class="text-muted-foreground">No shifts logged this week.</p>
                </div>

                <!-- Live Challenges & Next Week Plan Mirror -->
                <div
                  v-if="challenges.trim() || nextWeekPlan.trim()"
                  class="grid grid-cols-2 gap-3 border-t border-border pt-3 text-[11px]"
                >
                  <div class="min-w-0 space-y-0.5">
                    <p class="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Challenges
                    </p>
                    <p class="line-clamp-3 whitespace-pre-line text-foreground">
                      {{ challenges.trim() || 'None' }}
                    </p>
                  </div>
                  <div class="min-w-0 space-y-0.5">
                    <p class="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Next Week
                    </p>
                    <p class="line-clamp-3 whitespace-pre-line text-foreground">
                      {{ nextWeekPlan.trim() || '—' }}
                    </p>
                  </div>
                </div>

                <!-- Signature Lines Preview -->
                <div class="grid grid-cols-2 gap-4 border-t border-border pt-4 text-[10px]">
                  <div class="space-y-0.5">
                    <div class="border-t border-foreground/40 pt-1 font-medium text-foreground truncate">
                      {{ authStore.user?.name || 'Intern' }}
                    </div>
                    <p class="text-muted-foreground">Student Intern</p>
                  </div>
                  <div class="space-y-0.5">
                    <div class="border-t border-foreground/40 pt-1 font-medium text-foreground truncate">
                      {{ authStore.user?.internship_profile?.supervisor_name || 'Supervisor' }}
                    </div>
                    <p class="text-muted-foreground">Supervisor / Mentor</p>
                  </div>
                </div>
              </div>
            </div>
          </SpotlightCard>
        </div>
      </div>
    </Transition>
  </BlurFade>
</template>
