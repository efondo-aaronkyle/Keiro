<script setup lang="ts">
import { computed } from 'vue'
import type { DailyVelocityPoint } from '@/lib/analytics'
import { formatDurationMinutes } from '@/lib/duration'

const props = defineProps<{
  points: DailyVelocityPoint[]
  dailyTargetMinutes?: number
}>()

const targetMinutes = computed<number>(() => props.dailyTargetMinutes ?? 480)

const maxMinutes = computed<number>(() => {
  const highest = props.points.reduce((max, p) => Math.max(max, p.minutes), 0)
  return Math.max(targetMinutes.value, highest, 60)
})

const totalWeekMinutes = computed<number>(() =>
  props.points.reduce((sum, point) => sum + point.minutes, 0),
)

function barHeightPercent(minutes: number): number {
  if (minutes <= 0) return 4
  return Math.max(8, Math.min(100, Math.round((minutes / maxMinutes.value) * 100)))
}
</script>

<template>
  <section class="rounded-xl border border-border bg-card p-5 space-y-4">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 class="font-heading text-sm font-semibold">7-Day OJT Hours Velocity</h2>
        <p class="text-xs text-muted-foreground">
          Computed locally from IndexedDB · 8h daily reference
        </p>
      </div>
      <span class="font-mono text-sm font-semibold tabular-nums">
        {{ formatDurationMinutes(totalWeekMinutes) }}
      </span>
    </div>

    <div
      v-if="points.length > 0"
      class="grid grid-cols-7 items-end gap-2 sm:gap-3 h-36 pt-3"
      role="img"
      aria-label="7-day OJT hours bar chart"
    >
      <div
        v-for="point in points"
        :key="point.date"
        class="flex h-full flex-col items-center justify-end gap-1.5"
      >
        <span class="font-mono text-[11px] text-muted-foreground tabular-nums">
          {{ point.hours > 0 ? `${point.hours}h` : '0' }}
        </span>
        <div class="flex w-full flex-1 items-end justify-center">
          <div
            class="w-full max-w-[34px] rounded-t-md transition-all duration-300"
            :class="point.minutes > 0 ? 'bg-foreground' : 'bg-border'"
            :style="{ height: `${barHeightPercent(point.minutes)}%` }"
            :title="`${point.date}: ${formatDurationMinutes(point.minutes)}`"
          />
        </div>
        <span class="font-mono text-[11px] text-muted-foreground">{{ point.label }}</span>
      </div>
    </div>

    <div v-else class="py-8 text-center text-xs text-muted-foreground">
      Weekly velocity chart initializes once analytics helper is implemented.
    </div>
  </section>
</template>
