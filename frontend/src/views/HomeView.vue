<script setup lang="ts">
import { ArrowRight, CheckSquare, Clock, Code2, Flame, Play } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import StatCard from '@/components/shared/StatCard.vue'
import WeeklyVelocityChart from '@/components/shared/WeeklyVelocityChart.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { LocalDevNote, LocalStandupEntry, LocalTimeLog } from '@/db/keiro-db'
import { devNoteRepo, standupRepo, timeLogRepo } from '@/db/repositories'
import {
  buildWeeklyVelocity,
  calculateStandupStreak,
  type DailyVelocityPoint,
} from '@/lib/analytics'
import { calculateOjtCompletionPercent, formatDurationMinutes } from '@/lib/duration'
import { useAuthStore } from '@/stores/auth'
import { getWorkDateInTimezone, useTimerStore } from '@/stores/timer'

const router = useRouter()
const authStore = useAuthStore()
const timerStore = useTimerStore()

const logs = ref<LocalTimeLog[]>([])
const standups = ref<LocalStandupEntry[]>([])
const notes = ref<LocalDevNote[]>([])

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
const standupStreak = computed<number>(() =>
  calculateStandupStreak(standups.value, todayDate.value),
)
const weeklyVelocity = computed<DailyVelocityPoint[]>(() =>
  buildWeeklyVelocity(logs.value, todayDate.value),
)
const latestStandup = computed<LocalStandupEntry | null>(() => standups.value[0] ?? null)
const latestNote = computed<LocalDevNote | null>(() => notes.value[0] ?? null)

async function loadOverview(): Promise<void> {
  const [l, s, n] = await Promise.all([
    timeLogRepo.listActive(),
    standupRepo.listActive(),
    devNoteRepo.listActive(),
  ])
  logs.value = l
  standups.value = s
  notes.value = n
}

async function quickClockIn(): Promise<void> {
  await timerStore.clockIn(
    timezone.value,
    authStore.user?.internship_profile?.default_break_minutes ?? 60,
  )
  toast.success('Clocked in.')
  await router.push('/dtr')
}

onMounted(() => {
  void loadOverview()
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      :eyebrow="`Overview · ${authStore.user?.internship_profile?.role_title || 'Developer Intern'}`"
      :title="`Welcome back, ${authStore.user?.name || 'Intern'}.`"
    >
      <template #actions>
        <Button v-if="!timerStore.isClockedIn" size="sm" class="cursor-pointer" @click="quickClockIn">
          <Play class="h-3.5 w-3.5" />
          Clock In
        </Button>
        <RouterLink
          v-else
          to="/dtr"
          class="inline-flex items-center gap-2 rounded-lg border border-foreground/40 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground tabular-nums"
        >
          <span class="h-2 w-2 rounded-full bg-status-synced animate-pulse" />
          Active · {{ timerStore.formattedElapsed }}
        </RouterLink>
      </template>
    </PageHeader>

    <!-- Live KPI Strip with Vue Bits CountUp -->
    <section class="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      <StatCard
        label="Completed"
        :numeric-value="completedMinutes"
        :formatter="formatDurationMinutes"
        :hint="`${completionPercent}% of target`"
      >
        <template #icon><Clock class="h-4 w-4" /></template>
      </StatCard>

      <StatCard
        label="Remaining"
        :numeric-value="remainingMinutes"
        :formatter="formatDurationMinutes"
        :hint="`Goal: ${formatDurationMinutes(requiredMinutes)}`"
      >
        <template #icon><Clock class="h-4 w-4" /></template>
      </StatCard>

      <StatCard
        label="Standup Streak"
        :numeric-value="standupStreak"
        :suffix="standupStreak === 1 ? 'day' : 'days'"
        :hint="`${standups.length} total logged`"
      >
        <template #icon><Flame class="h-4 w-4" /></template>
      </StatCard>

      <StatCard
        label="Bug & TIL Notes"
        :numeric-value="notes.length"
        hint="Indexed offline"
      >
        <template #icon><Code2 class="h-4 w-4" /></template>
      </StatCard>
    </section>

    <!-- 7-Day Hours Velocity Chart -->
    <WeeklyVelocityChart :points="weeklyVelocity" />

    <!-- Recent Standup + Latest Note -->
    <section class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <article class="flex flex-col justify-between rounded-xl border border-border bg-card p-5 space-y-4">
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
            No standup entries yet. Capture today's plan before your daily sync.
          </p>
        </div>

        <RouterLink
          to="/standups"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-foreground hover:underline"
        >
          Open Standups
          <ArrowRight class="h-3.5 w-3.5" />
        </RouterLink>
      </article>

      <article class="flex flex-col justify-between rounded-xl border border-border bg-card p-5 space-y-4">
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-heading text-sm font-semibold flex items-center gap-2">
              <Code2 class="h-4 w-4 text-muted-foreground" />
              Latest Field Note
            </h2>
            <Badge v-if="latestNote" variant="secondary" class="font-mono text-[11px] uppercase">
              {{ latestNote.category }}
            </Badge>
          </div>
          <p v-if="latestNote" class="text-sm font-medium text-foreground truncate">
            {{ latestNote.title }}
          </p>
          <p v-else class="text-sm text-muted-foreground">
            Document your first debugging breakthrough or code snippet in the Bug &amp; TIL Journal.
          </p>
        </div>

        <RouterLink
          to="/notes"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-foreground hover:underline"
        >
          Open Bug &amp; TIL Journal
          <ArrowRight class="h-3.5 w-3.5" />
        </RouterLink>
      </article>
    </section>
  </BlurFade>
</template>
