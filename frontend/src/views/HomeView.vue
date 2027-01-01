<script lang="ts">
import type {
  ExcludedDayEntry as CachedExcludedDayEntry,
  LocalDevNote as CachedLocalDevNote,
  LocalStandupEntry as CachedLocalStandupEntry,
  LocalTask as CachedLocalTask,
  LocalTimeLog as CachedLocalTimeLog,
} from '@/db/keiro-db'

interface OverviewSnapshot {
  userId: string | null
  logs: CachedLocalTimeLog[]
  standups: CachedLocalStandupEntry[]
  notes: CachedLocalDevNote[]
  tasks: CachedLocalTask[]
  excludedDates: CachedExcludedDayEntry[]
}

// Warm module-level snapshot scoped by user ID so revisiting Overview renders instantly
// with zero skeleton flash while fresh IndexedDB reads hydrate silently in the background.
const overviewCache: { current: OverviewSnapshot | null } = { current: null }
</script>

<script setup lang="ts">
import {
  ArrowRight,
  CheckSquare,
  ChevronRight,
  Clock,
  Code2,
  Flame,
  Hourglass,
  ListTodo,
  Play,
  Plus,
  Sun,
} from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import CountUp from '@/components/motion/CountUp.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import ActiveShiftBanner from '@/components/shared/ActiveShiftBanner.vue'
import ActivityHeatmap from '@/components/shared/ActivityHeatmap.vue'
import WeeklyVelocityChart from '@/components/shared/WeeklyVelocityChart.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  ExcludedDayEntry,
  LocalDevNote,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'
import { devNoteRepo, profileRepo, standupRepo, taskRepo, timeLogRepo } from '@/db/repositories'
import {
  buildWeeklyVelocity,
  calculateStandupStreak,
  type DailyVelocityPoint,
} from '@/lib/analytics'
import { calculateOjtCompletionPercent, formatDurationMinutes } from '@/lib/duration'
import {
  calculateProjectedFinishDate,
  getExcludedDayTypeLabel,
  normalizeExcludedDays,
} from '@/lib/schedule'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone, useTimerStore } from '@/stores/timer'

const router = useRouter()
const authStore = useAuthStore()
const syncStore = useSyncStore()
const timerStore = useTimerStore()

const currentUserId = authStore.user?.id ?? null
const warmSnapshot =
  overviewCache.current && overviewCache.current.userId === currentUserId
    ? overviewCache.current
    : null

const loading = ref<boolean>(warmSnapshot === null)
const logs = ref<LocalTimeLog[]>(warmSnapshot ? warmSnapshot.logs : [])
const standups = ref<LocalStandupEntry[]>(warmSnapshot ? warmSnapshot.standups : [])
const notes = ref<LocalDevNote[]>(warmSnapshot ? warmSnapshot.notes : [])
const tasks = ref<LocalTask[]>(warmSnapshot ? warmSnapshot.tasks : [])
const excludedDates = ref<ExcludedDayEntry[]>(warmSnapshot ? warmSnapshot.excludedDates : [])

const skeletonBarHeights = [34, 58, 42, 74, 48, 30, 82]

const timezone = computed<string>(
  () => authStore.user?.internship_profile?.timezone || 'Asia/Manila',
)
const todayDate = computed<string>(() => getWorkDateInTimezone(new Date(), timezone.value))

const bannerDateLabel = computed<string>(() => {
  const parsed = new Date(`${todayDate.value}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return todayDate.value
  return parsed
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
    .toUpperCase()
})

const requiredMinutes = computed<number>(
  () => authStore.user?.internship_profile?.required_minutes ?? 30000,
)
const completedMinutes = computed<number>(() =>
  logs.value.reduce((sum, item) => sum + item.duration_minutes, 0),
)
const remainingMinutes = computed<number>(() =>
  Math.max(0, requiredMinutes.value - completedMinutes.value),
)
const completionPercent = computed<number>(() =>
  calculateOjtCompletionPercent(completedMinutes.value, requiredMinutes.value),
)
const todayLoggedMinutes = computed<number>(() =>
  logs.value
    .filter((item) => item.work_date === todayDate.value)
    .reduce((sum, item) => sum + item.duration_minutes, 0),
)
const finishForecast = computed(() =>
  calculateProjectedFinishDate({
    remainingMinutes: remainingMinutes.value,
    todayDate: todayDate.value,
    excludedDates: excludedDates.value,
    todayAlreadyLoggedMinutes: todayLoggedMinutes.value,
  }),
)
const estimatedDaysLeft = computed<number>(() => finishForecast.value.estimatedWorkdays)
const standupStreak = computed<number>(() =>
  calculateStandupStreak(standups.value, todayDate.value, excludedDates.value),
)
const weeklyVelocity = computed<DailyVelocityPoint[]>(() =>
  buildWeeklyVelocity(logs.value, todayDate.value),
)
const openTasks = computed<LocalTask[]>(() =>
  tasks.value.filter((task) => task.status !== 'done').slice(0, 4),
)
const latestStandup = computed<LocalStandupEntry | null>(() => standups.value[0] ?? null)
const latestNote = computed<LocalDevNote | null>(() => notes.value[0] ?? null)

async function loadOverview(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  const [l, s, n, t, profile] = await Promise.all([
    timeLogRepo.listActive(),
    standupRepo.listActive(),
    devNoteRepo.listActive(),
    taskRepo.listActive(),
    profileRepo.getCurrent(),
  ])
  logs.value = l
  standups.value = s
  notes.value = n
  tasks.value = t
  excludedDates.value = normalizeExcludedDays(
    profile?.excluded_dates ?? authStore.user?.internship_profile?.excluded_dates ?? [],
  )
  overviewCache.current = {
    userId: authStore.user?.id ?? null,
    logs: l,
    standups: s,
    notes: n,
    tasks: t,
    excludedDates: excludedDates.value,
  }
  loading.value = false
}

async function handleSaveExcludedDay(payload: {
  date: string
  entry: ExcludedDayEntry | null
}): Promise<void> {
  const withoutDate = excludedDates.value.filter((item) => item.date !== payload.date)
  const nextList = payload.entry
    ? normalizeExcludedDays([...withoutDate, payload.entry])
    : withoutDate

  const saved = await profileRepo.saveExcludedDates(nextList, authStore.user?.internship_profile)
  excludedDates.value = saved.excluded_dates ?? []
  if (overviewCache.current && overviewCache.current.userId === (authStore.user?.id ?? null)) {
    overviewCache.current.excludedDates = excludedDates.value
  }
  toast.success(
    payload.entry
      ? `Marked as ${getExcludedDayTypeLabel(payload.entry.type)}.`
      : 'Day off removed.',
  )
  void syncStore.syncNow()
}

async function quickClockIn(): Promise<void> {
  await timerStore.clockIn(
    timezone.value,
    authStore.user?.internship_profile?.default_break_minutes ?? 60,
  )
  toast.success('Clocked in. You can take a break or clock out anytime.')
  await loadOverview(false)
}

onMounted(() => {
  void loadOverview(warmSnapshot === null)
})
</script>

<template>
  <div class="space-y-5">
    <!-- Illustrated Warm Studio Hero Greeting Banner -->
    <header
      class="relative overflow-hidden rounded-2xl border-[1.5px] border-ink bg-card shadow-[3px_3px_0_0_var(--shadow-ink)]"
    >
      <!-- Offline-Precached Cozy Illustrated Studio Artwork -->
      <img
        src="/keiro-hero-banner.jpg"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-95 dark:opacity-35 select-none"
      />
      <!-- Soft Warm Paper Fade Scrim for Guaranteed Contrast -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 bg-gradient-to-r from-card via-card/90 via-45% to-card/10 dark:from-card dark:via-card/92 dark:to-card/45"
      />

      <div class="relative z-10 flex flex-col justify-between gap-4 p-5 sm:p-6 md:min-h-[156px]">
        <div class="space-y-1.5 max-w-xl">
          <p class="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground">
            <Sun class="h-3.5 w-3.5 text-foreground/80" />
            <span>{{ bannerDateLabel }}</span>
          </p>
          <h1 class="font-heading text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-foreground">
            Welcome back, {{ authStore.user?.name || 'Intern' }}.
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <Button
            v-if="!timerStore.isClockedIn"
            type="button"
            size="sm"
            class="h-9 px-4 cursor-pointer"
            @click="quickClockIn"
          >
            <Play class="h-3.5 w-3.5" />
            Clock In
          </Button>
          <Button
            v-else
            type="button"
            size="sm"
            class="h-9 px-4 cursor-pointer"
            @click="router.push('/dtr')"
          >
            <Clock class="h-3.5 w-3.5" />
            Daily Time Record
            <ArrowRight class="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            class="h-9 px-4 cursor-pointer"
            @click="router.push({ path: '/standups', query: { action: 'new' } })"
          >
            <Plus class="h-3.5 w-3.5" />
            Log Standup
          </Button>
        </div>
      </div>
    </header>

    <!-- Live Active Shift & Break Tracker Banner -->
    <ActiveShiftBanner @clocked-out="loadOverview(false)" />

    <!-- Exact-Position Skeleton State -->
    <template v-if="loading">
      <section
        class="grid grid-cols-1 divide-y divide-border rounded-2xl border-[1.5px] border-ink bg-card shadow-[2.5px_2.5px_0_0_var(--shadow-ink)] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0"
        aria-label="Loading metrics"
      >
        <div v-for="idx in 4" :key="idx" class="p-4 sm:p-5 space-y-3">
          <Skeleton class="h-3.5 w-24" />
          <Skeleton class="h-7 w-28" />
          <Skeleton class="h-3 w-32" />
        </div>
      </section>

      <section class="rounded-2xl border-[1.5px] border-ink bg-card p-5 space-y-4" aria-label="Loading velocity chart">
        <div class="flex items-center justify-between">
          <div class="space-y-1.5">
            <Skeleton class="h-4 w-44" />
            <Skeleton class="h-3.5 w-60" />
          </div>
          <Skeleton class="h-5 w-16" />
        </div>
        <div class="grid h-36 grid-cols-7 items-end gap-2 pt-6 sm:gap-3">
          <div
            v-for="(hPct, idx) in skeletonBarHeights"
            :key="idx"
            class="flex h-full flex-col items-center justify-end gap-2"
          >
            <Skeleton class="w-full max-w-[36px] rounded-t-md" :style="{ height: `${hPct}%` }" />
          </div>
        </div>
      </section>

      <section class="rounded-2xl border-[1.5px] border-ink bg-card p-5 space-y-5" aria-label="Loading activity heatmap">
        <Skeleton class="h-4 w-40" />
        <Skeleton class="h-32 w-full rounded-lg" />
      </section>
    </template>

    <!-- Live Hydrated Studio Overview -->
    <template v-else>
      <!-- Unified 4-Column Neo-Brutalist KPI Strip (Reference Layout) -->
      <BlurFade :delay="0.01">
        <section
          class="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border-[1.5px] border-ink bg-card shadow-[2.5px_2.5px_0_0_var(--shadow-ink)] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0"
          aria-label="Internship summary metrics"
        >
          <!-- KPI 1: Completed Hours -->
          <RouterLink
            to="/dtr"
            class="group flex flex-col justify-between gap-2.5 p-4 sm:p-5 transition-colors hover:bg-muted/45"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Clock class="size-3.5 text-foreground/75" />
                Completed Hours
              </span>
              <Badge variant="default" class="font-mono text-[10px] tabular-nums">
                {{ completionPercent }}%
              </Badge>
            </div>

            <div class="flex items-end justify-between gap-3">
              <p class="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                <CountUp :to="completedMinutes" :formatter="formatDurationMinutes" />
              </p>
              <svg viewBox="0 0 64 24" class="h-6 w-16 shrink-0" aria-hidden="true">
                <path
                  d="M2 20 L14 15 L26 17 L38 10 L50 12 L62 4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="text-status-synced"
                />
                <circle cx="62" cy="4" r="2.5" class="fill-status-synced" />
              </svg>
            </div>

            <div class="space-y-1.5">
              <div class="h-1.5 w-full overflow-hidden rounded-full border border-ink/30 bg-muted">
                <div
                  class="h-full rounded-full bg-pastel-mint transition-all duration-300"
                  :style="{ width: `${Math.min(100, Math.max(0, completionPercent))}%` }"
                />
              </div>
              <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
                {{ logs.length === 1 ? '1 shift' : `${logs.length} shifts` }} · Goal {{ formatDurationMinutes(requiredMinutes) }}
              </p>
            </div>
          </RouterLink>

          <!-- KPI 2: Remaining Hours & Smart Finish Forecast -->
          <RouterLink
            to="/dtr"
            class="group flex flex-col justify-between gap-2.5 p-4 sm:p-5 transition-colors hover:bg-muted/45"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Hourglass class="size-3.5 text-foreground/75" />
                Remaining Hours
              </span>
              <Badge variant="outline" class="bg-pastel-sky/70 font-mono text-[10px] tabular-nums">
                {{ estimatedDaysLeft === 1 ? '~1 day' : `~${estimatedDaysLeft} days` }}
              </Badge>
            </div>

            <div class="flex items-end justify-between gap-3">
              <p class="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                <CountUp :to="remainingMinutes" :formatter="formatDurationMinutes" />
              </p>
              <svg viewBox="0 0 64 24" class="h-6 w-16 shrink-0" aria-hidden="true">
                <path
                  d="M2 6 L16 9 L30 11 L44 15 L62 19"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="text-foreground/70"
                />
                <circle cx="62" cy="19" r="2.5" class="fill-foreground/70" />
              </svg>
            </div>

            <div class="space-y-0.5">
              <p class="truncate text-xs font-semibold text-foreground">
                {{ finishForecast.projectedDate ? `Est. finish: ${finishForecast.formattedDate}` : 'Goal reached!' }}
              </p>
              <p class="truncate font-mono text-[11px] text-muted-foreground">
                {{
                  finishForecast.skippedExcludedCount > 0
                    ? `Skips weekends & ${finishForecast.skippedExcludedCount} marked ${finishForecast.skippedExcludedCount === 1 ? 'day off' : 'days off'}`
                    : 'Skips weekends · 8h per day'
                }}
              </p>
            </div>
          </RouterLink>

          <!-- KPI 3: Standup Streak -->
          <RouterLink
            to="/standups"
            class="group flex flex-col justify-between gap-2.5 p-4 sm:p-5 transition-colors hover:bg-muted/45"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Flame class="size-3.5 text-foreground/75" />
                Standup Streak
              </span>
              <Badge variant="outline" class="bg-pastel-peach/80 font-mono text-[10px]">
                {{ standupStreak > 0 ? 'Active' : 'Start' }}
              </Badge>
            </div>

            <div class="flex items-end justify-between gap-3">
              <p class="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                <CountUp :to="standupStreak" />
                <span class="ml-1 font-sans text-xs font-medium text-muted-foreground">
                  {{ standupStreak === 1 ? 'day' : 'days' }}
                </span>
              </p>
              <svg viewBox="0 0 64 24" class="h-6 w-16 shrink-0" aria-hidden="true">
                <path
                  d="M2 18 L18 14 L32 16 L46 8 L62 6"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="text-status-pending"
                />
                <circle cx="62" cy="6" r="2.5" class="fill-status-pending" />
              </svg>
            </div>

            <div class="space-y-0.5">
              <p class="text-xs font-semibold text-foreground">
                {{ standups.length === 1 ? '1 standup logged' : `${standups.length} standups logged` }}
              </p>
              <p class="font-mono text-[11px] text-muted-foreground">
                Daily progress check-ins
              </p>
            </div>
          </RouterLink>

          <!-- KPI 4: Saved Notes -->
          <RouterLink
            to="/notes"
            class="group flex flex-col justify-between gap-2.5 p-4 sm:p-5 transition-colors hover:bg-muted/45"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Code2 class="size-3.5 text-foreground/75" />
                Saved Notes
              </span>
              <Badge variant="outline" class="bg-pastel-lavender/80 font-mono text-[10px]">
                Offline
              </Badge>
            </div>

            <div class="flex items-end justify-between gap-3">
              <p class="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                <CountUp :to="notes.length" />
              </p>
              <svg viewBox="0 0 64 24" class="h-6 w-16 shrink-0" aria-hidden="true">
                <path
                  d="M2 19 L18 17 L34 11 L48 13 L62 5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="text-foreground/70"
                />
                <circle cx="62" cy="5" r="2.5" class="fill-foreground/70" />
              </svg>
            </div>

            <div class="space-y-0.5">
              <p class="text-xs font-semibold text-foreground">
                Stored on this device
              </p>
              <p class="font-mono text-[11px] text-muted-foreground">
                Works offline · press Ctrl+K
              </p>
            </div>
          </RouterLink>
        </section>
      </BlurFade>

      <!-- Two-Column Studio Activity Grid (Up Next Tasks + Latest Updates) -->
      <BlurFade :delay="0.04">
        <section class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <!-- Left: Up Next / Active Tasks (Matches Reference "Needs You" List Card) -->
          <SpotlightCard class="lg:col-span-7">
            <div class="flex h-full flex-col p-5 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <h2 class="font-heading text-sm font-extrabold uppercase tracking-wide text-foreground">
                    Up Next
                  </h2>
                  <span
                    class="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-ink bg-pastel-pink px-1.5 font-mono text-[10px] font-bold text-foreground tabular-nums"
                  >
                    {{ openTasks.length }}
                  </span>
                </div>
                <RouterLink
                  to="/tasks"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
                >
                  View all
                  <ArrowRight class="h-3.5 w-3.5" />
                </RouterLink>
              </div>

              <div v-if="openTasks.length > 0" class="divide-y divide-border">
                <RouterLink
                  v-for="(task, idx) in openTasks"
                  :key="task.id"
                  to="/tasks"
                  class="group flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0 transition-colors"
                >
                  <div class="flex min-w-0 items-center gap-3">
                    <span
                      class="flex size-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]"
                      :class="
                        idx % 4 === 0
                          ? 'bg-pastel-lavender'
                          : idx % 4 === 1
                            ? 'bg-pastel-mint'
                            : idx % 4 === 2
                              ? 'bg-pastel-peach'
                              : 'bg-pastel-yellow'
                      "
                    >
                      <ListTodo class="h-4 w-4 text-foreground" />
                    </span>
                    <div class="min-w-0">
                      <p class="truncate text-sm font-semibold text-foreground group-hover:underline">
                        {{ task.title }}
                      </p>
                      <p class="truncate text-xs text-muted-foreground">
                        {{ task.status === 'in_progress' ? 'In Progress' : 'To Do' }}
                        <template v-if="task.due_date"> · Due {{ task.due_date }}</template>
                      </p>
                    </div>
                  </div>
                  <ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                </RouterLink>
              </div>

              <div v-else class="flex flex-1 flex-col items-start justify-center gap-3 py-4">
                <p class="text-sm text-muted-foreground">
                  No open tasks right now. Add mentor tickets or daily goals to track them here.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="cursor-pointer"
                  @click="router.push({ path: '/tasks', query: { action: 'new' } })"
                >
                  <Plus class="h-3.5 w-3.5" />
                  New Task
                </Button>
              </div>
            </div>
          </SpotlightCard>

          <!-- Right: Latest Standup & Latest Note Stack -->
          <div class="lg:col-span-5 flex flex-col gap-4">
            <SpotlightCard class="flex-1">
              <div class="flex h-full flex-col justify-between p-5 space-y-3">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5">
                      <span class="flex size-8 items-center justify-center rounded-xl border-[1.5px] border-ink bg-pastel-mint shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]">
                        <CheckSquare class="h-4 w-4 text-foreground" />
                      </span>
                      <h2 class="font-heading text-sm font-bold text-foreground">
                        Latest Standup
                      </h2>
                    </div>
                    <span v-if="latestStandup" class="font-mono text-xs text-muted-foreground">
                      {{ latestStandup.entry_date }}
                    </span>
                  </div>
                  <p v-if="latestStandup" class="text-sm text-muted-foreground line-clamp-2">
                    <strong class="text-foreground">Today:</strong> {{ latestStandup.today || '—' }}
                  </p>
                  <p v-else class="text-sm text-muted-foreground">
                    Write down what you worked on and your plan for today.
                  </p>
                </div>

                <div class="flex items-center justify-between gap-2">
                  <RouterLink
                    to="/standups"
                    class="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
                  >
                    Open Standups
                    <ArrowRight class="h-3.5 w-3.5" />
                  </RouterLink>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    class="h-7 px-2.5 text-xs cursor-pointer"
                    @click="router.push({ path: '/standups', query: { action: 'new' } })"
                  >
                    <Plus class="h-3 w-3" />
                    Update Today
                  </Button>
                </div>
              </div>
            </SpotlightCard>

            <SpotlightCard class="flex-1">
              <div class="flex h-full flex-col justify-between p-5 space-y-3">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5">
                      <span class="flex size-8 items-center justify-center rounded-xl border-[1.5px] border-ink bg-pastel-peach shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]">
                        <Code2 class="h-4 w-4 text-foreground" />
                      </span>
                      <h2 class="font-heading text-sm font-bold text-foreground">
                        Latest Note
                      </h2>
                    </div>
                    <Badge v-if="latestNote" variant="secondary" class="font-mono text-[10px] uppercase">
                      {{ latestNote.category }}
                    </Badge>
                  </div>
                  <p v-if="latestNote" class="text-sm font-semibold text-foreground truncate">
                    {{ latestNote.title }}
                  </p>
                  <p v-else class="text-sm text-muted-foreground">
                    Save a bug fix, code snippet, or lesson learned today.
                  </p>
                </div>

                <div class="flex items-center justify-between gap-2">
                  <RouterLink
                    :to="latestNote ? { path: '/notes', query: { note: latestNote.id } } : '/notes'"
                    class="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
                  >
                    Open Notes
                    <ArrowRight class="h-3.5 w-3.5" />
                  </RouterLink>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    class="h-7 px-2.5 text-xs cursor-pointer"
                    @click="router.push({ path: '/notes', query: { action: 'new' } })"
                  >
                    <Plus class="h-3 w-3" />
                    New Note
                  </Button>
                </div>
              </div>
            </SpotlightCard>
          </div>
        </section>
      </BlurFade>

      <BlurFade :delay="0.07">
        <WeeklyVelocityChart :points="weeklyVelocity" />
      </BlurFade>

      <BlurFade :delay="0.1">
        <ActivityHeatmap
          :logs="logs"
          :standups="standups"
          :tasks="tasks"
          :excluded-dates="excludedDates"
          :today-date="todayDate"
          :timezone="timezone"
          @save-excluded-day="handleSaveExcludedDay"
        />
      </BlurFade>
    </template>
  </div>
</template>
