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
import { ArrowRight, CheckSquare, Clock, Code2, Flame, Hourglass, Play, Plus } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import ActiveShiftBanner from '@/components/shared/ActiveShiftBanner.vue'
import ActivityHeatmap from '@/components/shared/ActivityHeatmap.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import StatCard from '@/components/shared/StatCard.vue'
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
import { calculateProjectedFinishDate, getExcludedDayTypeLabel, normalizeExcludedDays } from '@/lib/schedule'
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
  <div class="space-y-6">
    <PageHeader
      :title="`Welcome back, ${authStore.user?.name || 'Intern'}.`"
    >
      <template #actions>
        <Button
          v-if="!timerStore.isClockedIn"
          size="sm"
          class="cursor-pointer active:scale-[0.98]"
          @click="quickClockIn"
        >
          <Play class="h-3.5 w-3.5" />
          Clock In
        </Button>
      </template>
    </PageHeader>

    <!-- Live Active Shift & Break Tracker Banner -->
    <ActiveShiftBanner @clocked-out="loadOverview(false)" />

    <!-- Exact-Position Skeleton State matching dashboard-01 KPI & Chart Geometry -->
    <template v-if="loading">
      <section class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4" aria-label="Loading metrics">
        <article
          v-for="idx in 4"
          :key="idx"
          class="rounded-xl border border-border bg-card p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div class="flex items-center justify-between gap-2">
            <Skeleton class="h-3.5 w-24" />
            <Skeleton class="h-5 w-14 rounded-md" />
          </div>
          <div class="space-y-2">
            <Skeleton class="h-7 w-28" />
            <Skeleton v-if="idx === 1" class="h-1 w-full rounded-full" />
          </div>
          <div class="space-y-1.5">
            <Skeleton class="h-3.5 w-32" />
            <Skeleton class="h-3 w-24" />
          </div>
        </article>
      </section>

      <section class="rounded-xl border border-border bg-card p-5 space-y-4" aria-label="Loading velocity chart">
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
        <div class="grid grid-cols-7 gap-2 border-t border-border/60 pt-2 sm:gap-3">
          <div v-for="idx in 7" :key="idx" class="flex justify-center">
            <Skeleton class="h-3 w-7" />
          </div>
        </div>
      </section>

      <section class="rounded-xl border border-border bg-card p-5 space-y-5" aria-label="Loading activity heatmap">
        <div class="flex items-center justify-between gap-3">
          <div class="space-y-1.5">
            <Skeleton class="h-4 w-40" />
            <Skeleton class="h-3.5 w-72" />
          </div>
          <Skeleton class="h-7 w-28 rounded-md" />
        </div>
        <div class="grid grid-cols-2 gap-4 border-y border-border/70 py-3.5 sm:grid-cols-4">
          <div v-for="idx in 4" :key="idx" class="space-y-1.5">
            <Skeleton class="h-3 w-16" />
            <Skeleton class="h-4 w-14" />
          </div>
        </div>
        <Skeleton class="h-32 w-full rounded-lg" />
        <div class="grid grid-cols-1 gap-4 border-t border-border/70 pt-4 md:grid-cols-3">
          <div v-for="idx in 3" :key="idx" class="space-y-2">
            <Skeleton class="h-3.5 w-24" />
            <Skeleton class="h-3 w-40" />
            <Skeleton class="h-3 w-28" />
          </div>
        </div>
      </section>

      <section class="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Loading recent activity">
        <article
          v-for="idx in 2"
          :key="idx"
          class="rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <div class="flex items-center justify-between">
            <Skeleton class="h-4 w-32" />
            <Skeleton class="h-4 w-16" />
          </div>
          <div class="space-y-2">
            <Skeleton class="h-3.5 w-full" />
            <Skeleton class="h-3.5 w-3/4" />
          </div>
          <div class="flex items-center justify-between pt-1">
            <Skeleton class="h-3.5 w-28" />
            <Skeleton class="h-7 w-24 rounded-md" />
          </div>
        </article>
      </section>
    </template>

    <!-- Live Hydrated Content with dashboard-01 KPI Craft & First-Landing Cascade -->
    <template v-else>
      <section class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
        <BlurFade :delay="0.01" class="h-full">
          <StatCard
            label="Completed Hours"
            to="/dtr"
            :numeric-value="completedMinutes"
            :formatter="formatDurationMinutes"
            :badge="`${completionPercent}%`"
            :progress-percent="completionPercent"
            :summary="logs.length === 1 ? '1 shift logged' : `${logs.length} shifts logged`"
            :hint="`Goal: ${formatDurationMinutes(requiredMinutes)}`"
          >
            <template #icon><Clock class="size-3" /></template>
          </StatCard>
        </BlurFade>

        <BlurFade :delay="0.03" class="h-full">
          <StatCard
            label="Remaining Hours"
            to="/dtr"
            :numeric-value="remainingMinutes"
            :formatter="formatDurationMinutes"
            :badge="estimatedDaysLeft === 1 ? '~1 day' : `~${estimatedDaysLeft} days`"
            :summary="finishForecast.projectedDate ? `Est. finish: ${finishForecast.formattedDate}` : 'Goal reached!'"
            :hint="
              finishForecast.skippedExcludedCount > 0
                ? `Skips weekends & ${finishForecast.skippedExcludedCount} marked ${finishForecast.skippedExcludedCount === 1 ? 'day off' : 'days off'}`
                : 'Skips weekends · 8h per day'
            "
          >
            <template #icon><Hourglass class="size-3" /></template>
          </StatCard>
        </BlurFade>

        <BlurFade :delay="0.05" class="h-full">
          <StatCard
            label="Standup Streak"
            to="/standups"
            :numeric-value="standupStreak"
            :suffix="standupStreak === 1 ? 'day' : 'days'"
            :badge="standupStreak > 0 ? 'Active' : 'Start'"
            :summary="standups.length === 1 ? '1 standup logged' : `${standups.length} standups logged`"
            hint="Daily progress check-ins"
          >
            <template #icon><Flame class="size-3" /></template>
          </StatCard>
        </BlurFade>

        <BlurFade :delay="0.07" class="h-full">
          <StatCard
            label="Saved Notes"
            to="/notes"
            :numeric-value="notes.length"
            badge="Saved"
            summary="Stored on this device"
            hint="Works offline · press Ctrl+K"
          >
            <template #icon><Code2 class="size-3" /></template>
          </StatCard>
        </BlurFade>
      </section>

      <BlurFade :delay="0.09">
        <WeeklyVelocityChart :points="weeklyVelocity" />
      </BlurFade>

      <BlurFade :delay="0.11">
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

      <BlurFade :delay="0.13">
        <section class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SpotlightCard>
            <div class="flex h-full flex-col justify-between p-5 space-y-4">
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <h2 class="font-heading text-sm font-semibold flex items-center gap-2">
                    <CheckSquare class="h-4 w-4 text-muted-foreground" />
                    Latest Standup
                  </h2>
                  <span v-if="latestStandup" class="font-mono text-xs text-muted-foreground">
                    {{ latestStandup.entry_date }}
                  </span>
                </div>
                <p v-if="latestStandup" class="text-sm text-muted-foreground line-clamp-3">
                  <strong class="text-foreground">Today:</strong> {{ latestStandup.today || '—' }}
                </p>
                <p v-else class="text-sm text-muted-foreground">
                  No standups yet. Write down what you worked on and your plan for today.
                </p>
              </div>

              <div class="flex items-center justify-between gap-2 pt-1">
                <RouterLink
                  to="/standups"
                  class="inline-flex items-center gap-1.5 text-xs font-medium text-foreground hover:underline"
                >
                  Open Standups
                  <ArrowRight class="h-3.5 w-3.5" />
                </RouterLink>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="h-7 px-2.5 text-xs cursor-pointer"
                  @click="router.push('/standups')"
                >
                  <Plus class="h-3 w-3" />
                  Update Today
                </Button>
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard>
            <div class="flex h-full flex-col justify-between p-5 space-y-4">
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-heading text-sm font-semibold flex items-center gap-2">
                    <Code2 class="h-4 w-4 text-muted-foreground" />
                    Latest Note
                  </h2>
                  <Badge v-if="latestNote" variant="secondary" class="font-mono text-[11px] uppercase">
                    {{ latestNote.category }}
                  </Badge>
                </div>
                <p v-if="latestNote" class="text-sm font-medium text-foreground truncate">
                  {{ latestNote.title }}
                </p>
                <p v-else class="text-sm text-muted-foreground">
                  Save a bug fix, code snippet, or something new you learned today.
                </p>
              </div>

              <div class="flex items-center justify-between gap-2 pt-1">
                <RouterLink
                  :to="latestNote ? { path: '/notes', query: { note: latestNote.id } } : '/notes'"
                  class="inline-flex items-center gap-1.5 text-xs font-medium text-foreground hover:underline"
                >
                  Open Notes
                  <ArrowRight class="h-3.5 w-3.5" />
                </RouterLink>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="h-7 px-2.5 text-xs cursor-pointer"
                  @click="router.push('/notes')"
                >
                  <Plus class="h-3 w-3" />
                  New Note
                </Button>
              </div>
            </div>
          </SpotlightCard>
        </section>
      </BlurFade>
    </template>
  </div>
</template>
