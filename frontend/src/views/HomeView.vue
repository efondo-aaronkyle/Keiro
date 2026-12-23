<script setup lang="ts">
import { ArrowRight, CheckSquare, Clock, Code2, Flame, Play } from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import WeeklyVelocityChart from '@/components/shared/WeeklyVelocityChart.vue'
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
  <motion.div
    :initial="{ opacity: 0, y: 6 }"
    :animate="{ opacity: 1, y: 0 }"
    :transition="{ duration: 0.18, ease: 'easeOut' }"
    class="space-y-6"
  >
    <section class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1.5">
        <p class="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Overview · {{ authStore.user?.internship_profile?.role_title || 'Developer Intern' }}
        </p>
        <h1 class="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          Welcome back, {{ authStore.user?.name || 'Intern' }}.
        </h1>
      </div>

      <button
        v-if="!timerStore.isClockedIn"
        type="button"
        class="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer"
        @click="quickClockIn"
      >
        <Play class="h-3.5 w-3.5" />
        Clock In
      </button>
      <RouterLink
        v-else
        to="/dtr"
        class="inline-flex items-center gap-2 rounded-lg border border-foreground/40 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground tabular-nums"
      >
        <span class="h-2 w-2 rounded-full bg-status-synced animate-pulse" />
        Active · {{ timerStore.formattedElapsed }}
      </RouterLink>
    </section>

    <!-- Live KPI Strip -->
    <section class="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      <article class="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-2">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Completed</span>
          <Clock class="h-4 w-4" />
        </div>
        <p class="font-mono text-lg sm:text-xl font-semibold tabular-nums">
          {{ formatDurationMinutes(completedMinutes) }}
        </p>
        <p class="font-mono text-xs text-muted-foreground tabular-nums">
          {{ completionPercent }}% of target
        </p>
      </article>

      <article class="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-2">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Remaining</span>
          <Clock class="h-4 w-4" />
        </div>
        <p class="font-mono text-lg sm:text-xl font-semibold tabular-nums">
          {{ formatDurationMinutes(remainingMinutes) }}
        </p>
        <p class="font-mono text-xs text-muted-foreground tabular-nums">
          Goal: {{ formatDurationMinutes(requiredMinutes) }}
        </p>
      </article>

      <article class="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-2">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Standup Streak</span>
          <Flame class="h-4 w-4" />
        </div>
        <p class="font-mono text-lg sm:text-xl font-semibold tabular-nums">
          {{ standupStreak }} {{ standupStreak === 1 ? 'day' : 'days' }}
        </p>
        <p class="text-xs text-muted-foreground">{{ standups.length }} total logged</p>
      </article>

      <article class="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-2">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Bug &amp; TIL Notes</span>
          <Code2 class="h-4 w-4" />
        </div>
        <p class="font-mono text-lg sm:text-xl font-semibold tabular-nums">{{ notes.length }}</p>
        <p class="text-xs text-muted-foreground">Indexed offline</p>
      </article>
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
          <div class="flex items-center justify-between">
            <h2 class="font-heading text-sm font-semibold flex items-center gap-2">
              <Code2 class="h-4 w-4 text-muted-foreground" />
              Latest Field Note
            </h2>
            <span v-if="latestNote" class="font-mono text-[11px] uppercase text-muted-foreground">
              {{ latestNote.category }}
            </span>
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
  </motion.div>
</template>
