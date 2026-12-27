<script setup lang="ts">
import {
  ArrowRight,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  CheckSquare,
  Clock,
  Flame,
  ListTodo,
  RotateCcw,
} from 'lucide-vue-next'
import { motion } from 'motion-v'
import { TooltipProvider } from 'reka-ui'
import { computed, ref, watch } from 'vue'
import CountUp from '@/components/motion/CountUp.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type {
  ExcludedDayEntry,
  ExcludedDayType,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'
import { formatDurationMinutes } from '@/lib/duration'
import {
  buildActivityHeatmap,
  formatHeatmapDate,
  type HeatmapDayCell,
  type HeatmapLevel,
} from '@/lib/heatmap'
import { EXCLUDED_DAY_TYPES, getExcludedDayTypeLabel } from '@/lib/schedule'

const props = defineProps<{
  logs: LocalTimeLog[]
  standups: LocalStandupEntry[]
  tasks: LocalTask[]
  excludedDates?: ExcludedDayEntry[]
  todayDate: string
  timezone: string
  dailyGoalMinutes?: number
}>()

const emit = defineEmits<{
  (e: 'save-excluded-day', payload: { date: string; entry: ExcludedDayEntry | null }): void
}>()

const rangeOptions: Array<{ weeks: number; label: string }> = [
  { weeks: 12, label: '3M' },
  { weeks: 26, label: '6M' },
  { weeks: 52, label: '1Y' },
]

const selectedWeeks = ref<number>(52)
const selectedDate = ref<string>(props.todayDate)
const hoveredDay = ref<HeatmapDayCell | null>(null)
const gridWrapperRef = ref<HTMLElement | null>(null)
const tooltipPos = ref<{ x: number; y: number } | null>(null)
const dayOffPopoverOpen = ref<boolean>(false)
const dayOffType = ref<ExcludedDayType>('holiday')
const dayOffLabel = ref<string>('')

function handleCellHover(day: HeatmapDayCell, event: Event): void {
  hoveredDay.value = day
  const target = event.currentTarget as HTMLElement | null
  const container = gridWrapperRef.value
  if (!target || !container) {
    tooltipPos.value = null
    return
  }
  const targetRect = target.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  tooltipPos.value = {
    x: targetRect.left - containerRect.left + targetRect.width / 2,
    y: targetRect.top - containerRect.top,
  }
}

function clearCellHover(): void {
  hoveredDay.value = null
  tooltipPos.value = null
}

watch(
  () => props.todayDate,
  (nextToday, prevToday) => {
    if (selectedDate.value === prevToday) {
      selectedDate.value = nextToday
    }
  },
)

const heatmap = computed(() =>
  buildActivityHeatmap({
    logs: props.logs,
    standups: props.standups,
    tasks: props.tasks,
    excludedDates: props.excludedDates ?? [],
    todayDate: props.todayDate,
    timezone: props.timezone,
    weekCount: selectedWeeks.value,
    dailyGoalMinutes: props.dailyGoalMinutes ?? 480,
  }),
)

const monthLabelByWeek = computed<Record<number, string>>(() => {
  const map: Record<number, string> = {}
  for (const item of heatmap.value.monthLabels) {
    map[item.weekIndex] = item.label
  }
  return map
})

const selectedDay = computed<HeatmapDayCell>(() => {
  const found = heatmap.value.dayByDate[selectedDate.value]
  if (found) return found
  const todayCell = heatmap.value.dayByDate[props.todayDate]
  if (todayCell) return todayCell

  return {
    date: props.todayDate,
    weekday: 0,
    isFuture: false,
    isToday: true,
    totalMinutes: 0,
    shiftCount: 0,
    shifts: [],
    standup: null,
    completedTasks: [],
    excludedDay: null,
    level: 0,
  }
})

watch(dayOffPopoverOpen, (isOpen) => {
  if (isOpen) {
    dayOffType.value = selectedDay.value.excludedDay?.type ?? 'holiday'
    dayOffLabel.value = selectedDay.value.excludedDay?.label ?? ''
  }
})

function handleSaveDayOff(): void {
  emit('save-excluded-day', {
    date: selectedDay.value.date,
    entry: {
      date: selectedDay.value.date,
      type: dayOffType.value,
      label: dayOffLabel.value.trim(),
    },
  })
  dayOffPopoverOpen.value = false
}

function handleRemoveDayOff(): void {
  emit('save-excluded-day', {
    date: selectedDay.value.date,
    entry: null,
  })
  dayOffPopoverOpen.value = false
}

watch(selectedWeeks, () => {
  if (!heatmap.value.dayByDate[selectedDate.value]) {
    selectedDate.value = props.todayDate
  }
})

const gridSizingClass = computed<string>(() => {
  if (selectedWeeks.value >= 52) return 'min-w-[740px] w-full'
  if (selectedWeeks.value >= 26) return 'min-w-[480px] max-w-[680px] w-full'
  return 'min-w-[290px] max-w-[380px] w-full'
})

const gridGapClass = computed<string>(() => {
  if (selectedWeeks.value >= 52) return 'gap-[3px]'
  if (selectedWeeks.value >= 26) return 'gap-1'
  return 'gap-1.5'
})

const gridColumnsStyle = computed<Record<string, string>>(() => ({
  gridTemplateColumns: `repeat(${heatmap.value.weeks.length}, minmax(0, 1fr))`,
}))

const selectedDayNotes = computed<LocalTimeLog[]>(() =>
  selectedDay.value.shifts.filter((shift) => shift.summary_note.trim().length > 0),
)

function levelCellClass(level: HeatmapLevel, isFuture: boolean, isExcluded = false): string {
  if (isFuture) {
    return 'bg-secondary/35 border border-border/25 opacity-30'
  }
  if (level === 4) return 'bg-foreground border border-foreground'
  if (level === 3) return 'bg-foreground/70 border border-foreground/70'
  if (level === 2) return 'bg-foreground/45 border border-foreground/40'
  if (level === 1) return 'bg-foreground/20 border border-foreground/20'
  if (isExcluded) return 'bg-accent/70 border border-dashed border-foreground/55'
  return 'bg-secondary/80 border border-border/70'
}

function handleSelectDay(day: HeatmapDayCell): void {
  if (day.isFuture) return
  selectedDate.value = day.date
}

function tooltipSummary(day: HeatmapDayCell): string {
  const parts: string[] = []
  if (day.excludedDay) {
    const typeLabel = getExcludedDayTypeLabel(day.excludedDay.type)
    parts.push(day.excludedDay.label ? `${typeLabel}: ${day.excludedDay.label}` : typeLabel)
  }
  if (day.totalMinutes > 0) {
    parts.push(formatDurationMinutes(day.totalMinutes))
  }
  if (day.standup) {
    parts.push('Standup')
  }
  if (day.completedTasks.length > 0) {
    parts.push(
      day.completedTasks.length === 1
        ? '1 task done'
        : `${day.completedTasks.length} tasks done`,
    )
  }
  return parts.length > 0 ? parts.join(' · ') : 'No activity logged'
}

const legendLevels: HeatmapLevel[] = [0, 1, 2, 3, 4]
</script>

<template>
  <SpotlightCard class="bg-gradient-to-t from-card via-card to-card/60">
    <section class="p-5 space-y-5" aria-label="Attendance and activity heatmap">
      <!-- Header & Range Switcher -->
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <CalendarDays class="h-4 w-4 text-muted-foreground" />
            <h2 class="font-heading text-sm font-semibold">Attendance &amp; Activity</h2>
          </div>
          <p class="text-xs text-muted-foreground">
            See your daily consistency at a glance. Click any square to view that day's work.
          </p>
        </div>

        <div
          class="inline-flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5"
          role="tablist"
          aria-label="Activity range"
        >
          <button
            v-for="option in rangeOptions"
            :key="option.weeks"
            type="button"
            role="tab"
            :aria-selected="selectedWeeks === option.weeks"
            class="relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
            :class="
              selectedWeeks === option.weeks
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="selectedWeeks = option.weeks"
          >
            <motion.span
              v-if="selectedWeeks === option.weeks"
              layout-id="keiro-heatmap-range-pill"
              :transition="{ type: 'spring', stiffness: 450, damping: 34 }"
              class="absolute inset-0 rounded-md bg-accent"
            />
            <span class="relative z-10">{{ option.label }}</span>
          </button>
        </div>
      </div>

      <!-- Flat Hairline Consistency Stats Strip -->
      <div class="grid grid-cols-2 gap-4 border-y border-border/70 py-3.5 sm:grid-cols-4 sm:divide-x sm:divide-border/70">
        <div class="space-y-0.5">
          <p class="text-[11px] text-muted-foreground">Active Days</p>
          <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
            <CountUp :to="heatmap.summary.activeDays" />
          </p>
        </div>

        <div class="space-y-0.5 sm:pl-4">
          <p class="text-[11px] text-muted-foreground">Current Streak</p>
          <p class="flex items-center gap-1 font-mono text-sm font-semibold text-foreground tabular-nums">
            <Flame v-if="heatmap.summary.currentStreak > 0" class="h-3.5 w-3.5 text-muted-foreground" />
            <CountUp :to="heatmap.summary.currentStreak" />
            <span class="font-sans text-xs font-normal text-muted-foreground">
              {{ heatmap.summary.currentStreak === 1 ? 'day' : 'days' }}
            </span>
          </p>
        </div>

        <div class="space-y-0.5 sm:pl-4">
          <p class="text-[11px] text-muted-foreground">Best Streak</p>
          <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
            <CountUp :to="heatmap.summary.longestStreak" />
            <span class="ml-1 font-sans text-xs font-normal text-muted-foreground">
              {{ heatmap.summary.longestStreak === 1 ? 'day' : 'days' }}
            </span>
          </p>
        </div>

        <div class="space-y-0.5 sm:pl-4">
          <p class="text-[11px] text-muted-foreground">Hours Logged</p>
          <p class="font-mono text-sm font-semibold text-foreground tabular-nums">
            <CountUp :to="heatmap.summary.totalMinutes" :formatter="formatDurationMinutes" />
          </p>
        </div>
      </div>

      <!-- Full-Width GitHub-Style Monochrome Grid (Single Shared Tooltip for Instant Mount) -->
      <div class="space-y-2.5">
        <div ref="gridWrapperRef" class="relative">
          <ScrollArea class="w-full">
            <div
              class="flex flex-col gap-1.5 px-1.5 py-2"
              :class="gridSizingClass"
              @mouseleave="clearCellHover"
            >
              <!-- Month Labels Row -->
              <div class="flex items-center">
                <div class="w-8 shrink-0" aria-hidden="true" />
                <div
                  class="grid flex-1"
                  :class="gridGapClass"
                  :style="gridColumnsStyle"
                >
                  <div
                    v-for="week in heatmap.weeks"
                    :key="`month-${week.weekIndex}`"
                    class="relative h-4"
                  >
                    <span
                      v-if="monthLabelByWeek[week.weekIndex]"
                      class="absolute left-0 top-0 whitespace-nowrap font-mono text-[10px] text-muted-foreground"
                    >
                      {{ monthLabelByWeek[week.weekIndex] }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- Weekday Gutter + Week Columns -->
              <div class="flex items-stretch">
                <div
                  class="grid w-8 shrink-0 grid-rows-7 pr-2 select-none"
                  :class="gridGapClass"
                  aria-hidden="true"
                >
                  <span />
                  <span class="flex items-center font-mono text-[10px] leading-none text-muted-foreground">
                    Mon
                  </span>
                  <span />
                  <span class="flex items-center font-mono text-[10px] leading-none text-muted-foreground">
                    Wed
                  </span>
                  <span />
                  <span class="flex items-center font-mono text-[10px] leading-none text-muted-foreground">
                    Fri
                  </span>
                  <span />
                </div>

                <div
                  class="grid flex-1"
                  :class="gridGapClass"
                  :style="gridColumnsStyle"
                  role="grid"
                  aria-label="Daily attendance heatmap"
                >
                  <div
                    v-for="week in heatmap.weeks"
                    :key="week.startDate"
                    class="grid grid-rows-7"
                    :class="gridGapClass"
                    role="row"
                  >
                    <template v-for="day in week.days" :key="day.date">
                      <span
                        v-if="day.isFuture"
                        class="block w-full aspect-square rounded-[3px]"
                        :class="levelCellClass(0, true)"
                        aria-hidden="true"
                      />
                      <button
                        v-else
                        type="button"
                        class="block w-full aspect-square rounded-[3px] transition-all duration-200 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1 focus-visible:ring-offset-card cursor-pointer"
                        :class="[
                          levelCellClass(day.level, false, day.excludedDay !== null),
                          selectedDate === day.date
                            ? 'ring-2 ring-foreground ring-offset-2 ring-offset-card relative z-10'
                            : day.isToday
                              ? 'ring-1 ring-foreground/55 ring-offset-1 ring-offset-card'
                              : '',
                        ]"
                        :aria-label="`${day.date}: ${tooltipSummary(day)}`"
                        :aria-pressed="selectedDate === day.date"
                        @mouseenter="handleCellHover(day, $event)"
                        @focus="handleCellHover(day, $event)"
                        @blur="clearCellHover"
                        @click="handleSelectDay(day)"
                      />
                    </template>
                  </div>
                </div>
              </div>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>

          <!-- Single Shared Floating Tooltip (Replaces 364 Reka Tooltip Trees) -->
          <div
            v-if="hoveredDay && tooltipPos"
            role="tooltip"
            class="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-md bg-foreground px-3 py-1.5 text-xs text-background shadow-md transition-opacity duration-100"
            :style="{
              left: `${Math.max(88, tooltipPos.x)}px`,
              top: `${tooltipPos.y - 8}px`,
            }"
          >
            <p class="whitespace-nowrap font-medium">{{ formatHeatmapDate(hoveredDay.date) }}</p>
            <p class="whitespace-nowrap font-mono text-[11px] opacity-80 tabular-nums">
              {{ tooltipSummary(hoveredDay) }}
            </p>
          </div>
        </div>

        <!-- Live Hover Readout + Monochrome Legend -->
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span class="min-h-[16px] font-mono tabular-nums">
            <template v-if="hoveredDay">
              <strong class="font-sans font-medium text-foreground">
                {{ formatHeatmapDate(hoveredDay.date) }}
              </strong>
              · {{ tooltipSummary(hoveredDay) }}
            </template>
            <template v-else>
              <span class="font-sans">
                Brighter squares = more hours logged toward your 8h daily goal.
              </span>
            </template>
          </span>

          <div class="flex items-center gap-3">
            <span class="inline-flex items-center gap-1.5">
              <span
                class="inline-block h-3 w-3 rounded-[3px] bg-accent/70 border border-dashed border-foreground/55"
                aria-hidden="true"
              />
              <span>Day Off</span>
            </span>

            <div class="flex items-center gap-1.5">
              <span>Less</span>
              <span
                v-for="lvl in legendLevels"
                :key="lvl"
                class="inline-block h-3 w-3 rounded-[3px]"
                :class="levelCellClass(lvl, false)"
                aria-hidden="true"
              />
              <span>More</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Always-Visible Flat Day Details Section (Zero Blank Flash / Zero Layout Jump) -->
      <div class="border-t border-border/70 pt-4" aria-label="Selected day details">
        <motion.div
          :key="selectedDay.date"
          :initial="{ opacity: 0.6, y: 4 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.14, ease: 'easeOut' }"
          class="space-y-4"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="font-heading text-sm font-semibold">
                {{ formatHeatmapDate(selectedDay.date) }}
              </h3>
              <Badge v-if="selectedDay.isToday" variant="secondary" class="text-[11px]">
                Today
              </Badge>
              <Badge
                v-if="selectedDay.totalMinutes >= (dailyGoalMinutes ?? 480)"
                variant="default"
                class="gap-1 text-[11px]"
              >
                <CheckCircle2 class="h-3 w-3" />
                Full Day
              </Badge>
              <TooltipProvider v-if="selectedDay.excludedDay" :delay-duration="150">
                <Tooltip>
                  <TooltipTrigger as-child>
                    <motion.span
                      :key="`${selectedDay.date}-${selectedDay.excludedDay.type}-${selectedDay.excludedDay.label}`"
                      :initial="{ opacity: 0, scale: 0.92 }"
                      :animate="{ opacity: 1, scale: 1 }"
                      :transition="{ duration: 0.16, ease: 'easeOut' }"
                      class="inline-flex"
                    >
                      <Badge
                        variant="outline"
                        class="gap-1 border-dashed border-foreground/40 bg-accent/50 text-[11px]"
                      >
                        <CalendarOff class="h-3 w-3" />
                        {{ getExcludedDayTypeLabel(selectedDay.excludedDay.type) }}
                        <template v-if="selectedDay.excludedDay.label">
                          · {{ selectedDay.excludedDay.label }}
                        </template>
                      </Badge>
                    </motion.span>
                  </TooltipTrigger>
                  <TooltipContent side="top" class="text-xs">
                    Excused day off — protects your attendance streak
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            <div class="flex items-center gap-1.5">
              <Popover v-model:open="dayOffPopoverOpen">
                <PopoverTrigger as-child>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    class="h-7 px-2.5 text-xs cursor-pointer"
                  >
                    <CalendarOff class="h-3 w-3" />
                    {{ selectedDay.excludedDay ? 'Edit Day Off' : 'Mark Day Off' }}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" :side-offset="6" class="w-76 border-border bg-card p-3.5 text-foreground shadow-xl">
                  <form class="space-y-3" @submit.prevent="handleSaveDayOff">
                    <div class="space-y-0.5">
                      <p class="font-heading text-xs font-semibold">
                        {{ formatHeatmapDate(selectedDay.date) }}
                      </p>
                      <p class="text-[11px] leading-snug text-muted-foreground">
                        Marks this date as an excused day off so it won't break your attendance streak.
                      </p>
                    </div>

                    <div class="grid grid-cols-3 gap-1 rounded-lg border border-border bg-background p-0.5">
                      <button
                        v-for="opt in EXCLUDED_DAY_TYPES"
                        :key="opt.type"
                        type="button"
                        class="relative rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer"
                        :class="
                          dayOffType === opt.type
                            ? 'text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        "
                        @click="dayOffType = opt.type"
                      >
                        <motion.span
                          v-if="dayOffType === opt.type"
                          layout-id="keiro-dayoff-type-pill"
                          :transition="{ type: 'spring', stiffness: 460, damping: 35 }"
                          class="absolute inset-0 rounded-md bg-accent"
                        />
                        <span class="relative z-10">{{ opt.shortLabel }}</span>
                      </button>
                    </div>

                    <div class="space-y-1">
                      <Label for="hm-dayoff-note" class="text-[11px] text-muted-foreground">
                        Note (optional)
                      </Label>
                      <Input
                        id="hm-dayoff-note"
                        v-model="dayOffLabel"
                        type="text"
                        maxlength="80"
                        placeholder="e.g., Thesis Defense or Holiday"
                        class="h-8 bg-background text-xs"
                      />
                    </div>

                    <div class="flex items-center justify-between gap-2 pt-1">
                      <Button
                        v-if="selectedDay.excludedDay"
                        type="button"
                        variant="ghost"
                        size="sm"
                        class="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                        @click="handleRemoveDayOff"
                      >
                        Remove
                      </Button>
                      <RouterLink
                        v-else
                        to="/settings"
                        class="text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                        @click="dayOffPopoverOpen = false"
                      >
                        Add upcoming in Settings
                      </RouterLink>
                      <Button type="submit" size="sm" class="h-7 px-3 text-xs cursor-pointer">
                        Save
                      </Button>
                    </div>
                  </form>
                </PopoverContent>
              </Popover>

              <Button
                v-if="!selectedDay.isToday"
                type="button"
                variant="ghost"
                size="sm"
                class="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                @click="selectedDate = todayDate"
              >
                <RotateCcw class="h-3 w-3" />
                Back to Today
              </Button>
            </div>
          </div>

          <div
            class="grid grid-cols-1 gap-4 md:grid-cols-3 md:divide-x md:divide-border/70"
          >
            <!-- Hours Worked -->
            <div class="space-y-2 md:pr-4">
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Clock class="h-3.5 w-3.5 text-muted-foreground" />
                  Hours Worked
                </span>
                <span class="font-mono text-xs font-semibold tabular-nums">
                  {{ formatDurationMinutes(selectedDay.totalMinutes) }}
                </span>
              </div>

              <div v-if="selectedDayNotes.length > 0" class="space-y-1">
                <p
                  v-for="shift in selectedDayNotes.slice(0, 2)"
                  :key="shift.id"
                  class="text-xs text-muted-foreground leading-relaxed line-clamp-2"
                >
                  <span
                    v-if="selectedDay.shifts.length > 1"
                    class="font-mono text-[11px] text-foreground tabular-nums"
                  >
                    {{ formatDurationMinutes(shift.duration_minutes) }} ·
                  </span>
                  {{ shift.summary_note }}
                </p>
              </div>
              <p v-else-if="selectedDay.shiftCount > 0" class="text-xs text-muted-foreground">
                {{
                  selectedDay.shiftCount === 1
                    ? '1 shift logged.'
                    : `${selectedDay.shiftCount} shifts logged.`
                }}
              </p>
              <p v-else class="text-xs text-muted-foreground">
                No shifts logged on this day.
              </p>

              <RouterLink
                to="/dtr"
                class="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline"
              >
                Open Daily Time Record
                <ArrowRight class="h-3 w-3" />
              </RouterLink>
            </div>

            <!-- Daily Standup -->
            <div class="space-y-2 md:px-4">
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <CheckSquare class="h-3.5 w-3.5 text-muted-foreground" />
                  Daily Standup
                </span>
                <Badge
                  :variant="selectedDay.standup ? 'secondary' : 'outline'"
                  class="text-[10px]"
                >
                  {{ selectedDay.standup ? 'Logged' : 'Not logged' }}
                </Badge>
              </div>

              <p
                v-if="selectedDay.standup"
                class="text-xs text-muted-foreground leading-relaxed line-clamp-2"
              >
                {{ selectedDay.standup.today || selectedDay.standup.yesterday || 'Standup saved.' }}
              </p>
              <p v-else class="text-xs text-muted-foreground">
                No standup recorded for this date.
              </p>

              <RouterLink
                to="/standups"
                class="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline"
              >
                Open Standups
                <ArrowRight class="h-3 w-3" />
              </RouterLink>
            </div>

            <!-- Tasks Finished -->
            <div class="space-y-2 md:pl-4">
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <ListTodo class="h-3.5 w-3.5 text-muted-foreground" />
                  Tasks Finished
                </span>
                <span class="font-mono text-xs font-semibold tabular-nums">
                  {{ selectedDay.completedTasks.length }}
                </span>
              </div>

              <ul v-if="selectedDay.completedTasks.length > 0" class="space-y-1">
                <li
                  v-for="task in selectedDay.completedTasks.slice(0, 3)"
                  :key="task.id"
                  class="flex items-start gap-1.5 text-xs text-muted-foreground"
                >
                  <CheckCircle2 class="mt-0.5 h-3 w-3 shrink-0 text-status-synced" />
                  <span class="truncate">{{ task.title }}</span>
                </li>
                <li
                  v-if="selectedDay.completedTasks.length > 3"
                  class="text-[11px] text-muted-foreground/80"
                >
                  +{{ selectedDay.completedTasks.length - 3 }} more completed
                </li>
              </ul>
              <p v-else class="text-xs text-muted-foreground">
                No tasks marked done on this day.
              </p>

              <RouterLink
                to="/tasks"
                class="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline"
              >
                Open Tasks
                <ArrowRight class="h-3 w-3" />
              </RouterLink>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  </SpotlightCard>
</template>
