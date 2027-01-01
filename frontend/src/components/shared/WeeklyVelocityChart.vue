<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, ref } from 'vue'
import type { DailyVelocityPoint } from '@/lib/analytics'
import { formatDurationMinutes } from '@/lib/duration'

const props = defineProps<{
  points: DailyVelocityPoint[]
  dailyTargetMinutes?: number
}>()

const hoveredIndex = ref<number | null>(null)

const targetMinutes = computed<number>(() => props.dailyTargetMinutes ?? 480)

const maxMinutes = computed<number>(() => {
  const highest = props.points.reduce((max, p) => Math.max(max, p.minutes), 0)
  return Math.max(targetMinutes.value, highest, 60)
})

const targetLineBottomPercent = computed<number>(() =>
  Math.min(100, Math.round((targetMinutes.value / maxMinutes.value) * 100)),
)

const totalWeekMinutes = computed<number>(() =>
  props.points.reduce((sum, point) => sum + point.minutes, 0),
)

const activePoint = computed<DailyVelocityPoint | null>(() => {
  if (hoveredIndex.value === null) return null
  return props.points[hoveredIndex.value] ?? null
})

function barHeightPercent(minutes: number): number {
  if (minutes <= 0) return 0
  return Math.max(6, Math.min(100, Math.round((minutes / maxMinutes.value) * 100)))
}

function targetPercent(minutes: number): number {
  return Math.round((minutes / targetMinutes.value) * 100)
}
</script>

<template>
  <section class="rounded-2xl border-[1.5px] border-ink bg-card p-5 shadow-[2.5px_2.5px_0_0_var(--shadow-ink)] space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="font-heading text-sm font-semibold">Hours Logged (Last 7 Days)</h2>
        <p class="text-xs text-muted-foreground font-mono tabular-nums">
          <template v-if="activePoint">
            {{ activePoint.date }} · {{ formatDurationMinutes(activePoint.minutes) }}
            ({{ targetPercent(activePoint.minutes) }}% of 8h goal)
          </template>
          <template v-else>
            Hover or tap a day to see hours · 8h daily goal
          </template>
        </p>
      </div>
      <span class="font-mono text-sm font-semibold tabular-nums">
        {{ formatDurationMinutes(totalWeekMinutes) }}
      </span>
    </div>

    <div
      v-if="points.length > 0"
      class="pt-5"
      role="img"
      aria-label="7-day hours logged bar chart"
      @mouseleave="hoveredIndex = null"
    >
      <!-- Plot Row: Dedicated Y-Axis Gutter + 7-Day Plot Area (Zero Overlap Guaranteed) -->
      <div class="flex items-stretch gap-3">
        <!-- Reserved Left Axis Gutter for 8h Target Label -->
        <div class="relative h-36 w-12 shrink-0 select-none">
          <span
            class="absolute right-0 translate-y-1/2 whitespace-nowrap font-mono text-[10px] leading-none text-muted-foreground/80 tabular-nums"
            :style="{ bottom: `${targetLineBottomPercent}%` }"
          >
            8h goal
          </span>
        </div>

        <!-- Bars & Dashed Reference Line share identical h-36 coordinate space -->
        <div class="relative h-36 flex-1 min-w-0">
          <!-- Dashed 8h Target Reference Line -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/90"
            :style="{ bottom: `${targetLineBottomPercent}%` }"
          />

          <!-- Bars Grid -->
          <div class="relative z-10 grid h-full grid-cols-7 gap-2 sm:gap-3">
            <button
              v-for="(point, index) in points"
              :key="point.date"
              type="button"
              class="group relative flex h-full items-end justify-center focus-visible:outline-none cursor-pointer"
              :aria-label="`${point.date}: ${formatDurationMinutes(point.minutes)}`"
              @mouseenter="hoveredIndex = index"
              @focus="hoveredIndex = index"
              @click="hoveredIndex = index"
            >
              <!-- Value anchored cleanly above each bar -->
              <span
                class="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[11px] leading-none tabular-nums transition-colors duration-150"
                :style="{
                  bottom:
                    point.minutes > 0
                      ? `calc(${barHeightPercent(point.minutes)}% + 6px)`
                      : '10px',
                }"
                :class="
                  hoveredIndex === index
                    ? 'text-foreground font-semibold'
                    : point.minutes > 0
                      ? 'text-muted-foreground'
                      : 'text-muted-foreground/35'
                "
              >
                {{ point.hours > 0 ? `${point.hours}h` : '·' }}
              </span>

              <!-- Bar -->
              <motion.div
                v-if="point.minutes > 0"
                :initial="{ scaleY: 0, opacity: 0.4 }"
                :animate="{ scaleY: 1, opacity: 1 }"
                :transition="{ duration: 0.24, delay: index * 0.03, ease: 'easeOut' }"
                class="w-full max-w-[36px] origin-bottom rounded-t-lg border-[1.5px] border-b-0 border-ink transition-all duration-150"
                :class="[
                  point.minutes >= targetMinutes ? 'bg-pastel-mint' : 'bg-pastel-yellow',
                  hoveredIndex !== null && hoveredIndex !== index ? 'opacity-50' : 'opacity-100',
                ]"
                :style="{ height: `${barHeightPercent(point.minutes)}%` }"
              />
              <div
                v-else
                class="h-1 w-full max-w-[36px] rounded-full transition-colors duration-150"
                :class="hoveredIndex === index ? 'bg-foreground/40' : 'bg-border'"
              />
            </button>
          </div>
        </div>
      </div>

      <!-- Day Labels Row (aligned directly under the 7-bar plot area) -->
      <div class="mt-2.5 flex items-start gap-3">
        <div class="w-12 shrink-0" aria-hidden="true" />
        <div class="grid flex-1 min-w-0 grid-cols-7 gap-2 sm:gap-3 border-t border-border/60 pt-2">
          <div
            v-for="(point, index) in points"
            :key="`lbl-${point.date}`"
            class="flex flex-col items-center gap-0.5"
          >
            <span
              class="font-mono text-[11px] transition-colors"
              :class="
                index === points.length - 1 || hoveredIndex === index
                  ? 'font-semibold text-foreground'
                  : 'text-muted-foreground'
              "
            >
              {{ point.label }}
            </span>
            <span
              v-if="index === points.length - 1"
              class="h-1 w-1 rounded-full bg-foreground"
              aria-label="Today"
            />
          </div>
        </div>
      </div>
    </div>

    <div v-else class="py-8 text-center text-xs text-muted-foreground">
      No shifts recorded in the last 7 days.
    </div>
  </section>
</template>
