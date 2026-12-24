<script lang="ts" setup>
import type { CalendarRootEmits, CalendarRootProps, DateValue } from "reka-ui"
import type { HTMLAttributes, Ref } from "vue"
import type { LayoutTypes } from "."
import { getLocalTimeZone, today } from "@internationalized/date"
import { createReusableTemplate, reactiveOmit, useVModel } from "@vueuse/core"
import { cn } from "cn"
import { CalendarRoot, useDateFormatter, useForwardPropsEmits, useLocale } from "reka-ui"
import { createYear, createYearRange, toDate } from "reka-ui/date"
import { computed, toRaw, toRef, watch } from "vue"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CalendarCell, CalendarCellTrigger, CalendarGrid, CalendarGridBody, CalendarGridHead, CalendarGridRow, CalendarHeadCell, CalendarHeader, CalendarHeading, CalendarNextButton, CalendarPrevButton } from "."

const props = withDefaults(defineProps<CalendarRootProps & { class?: HTMLAttributes["class"], layout?: LayoutTypes, yearRange?: DateValue[] }>(), {
  modelValue: undefined,
  layout: undefined,
})
const emits = defineEmits<CalendarRootEmits>()

const delegatedProps = reactiveOmit(props, "class", "layout", "placeholder")

const placeholder = useVModel(props, "placeholder", emits, {
  passive: true,
  defaultValue: props.defaultPlaceholder ?? today(getLocalTimeZone()),
}) as Ref<DateValue>

const locale = useLocale(toRef(() => props.locale))
const formatter = useDateFormatter(locale.value)
watch(locale, value => formatter.setLocale(value))

const yearRange = computed(() => {
  const anchor = toRaw(props.placeholder) ?? props.defaultPlaceholder ?? today(getLocalTimeZone())
  return props.yearRange ?? createYearRange({
    start: props?.minValue ?? anchor.cycle("year", -10),
    end: props?.maxValue ?? anchor.cycle("year", 10),
  })
})

const [DefineMonthTemplate, ReuseMonthTemplate] = createReusableTemplate<{ date: DateValue }>()
const [DefineYearTemplate, ReuseYearTemplate] = createReusableTemplate<{ date: DateValue }>()

const forwarded = useForwardPropsEmits(delegatedProps, emits)

function handleMonthSelect(value: unknown): void {
  const num = Number(value)
  if (!Number.isNaN(num) && num >= 1 && num <= 12) {
    placeholder.value = placeholder.value.set({ month: num })
  }
}

function handleYearSelect(value: unknown): void {
  const num = Number(value)
  if (!Number.isNaN(num)) {
    placeholder.value = placeholder.value.set({ year: num })
  }
}
</script>

<template>
  <DefineMonthTemplate v-slot="{ date }">
    <Select
      :model-value="String(date.month)"
      @update:model-value="handleMonthSelect"
    >
      <SelectTrigger
        size="sm"
        aria-label="Select month"
        class="h-7 gap-1 border-border bg-background px-2 font-mono text-xs text-foreground cursor-pointer"
      >
        <SelectValue>
          {{ formatter.custom(toDate(date), { month: 'short', calendar: date.calendar.identifier }) }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent class="z-[60] max-h-56 min-w-[5.5rem] border-border-hover bg-background text-foreground shadow-xl">
        <SelectItem
          v-for="month in createYear({ dateObj: date })"
          :key="month.toString()"
          :value="String(month.month)"
          class="font-mono text-xs"
        >
          {{ formatter.custom(toDate(month), { month: 'short', calendar: month.calendar.identifier }) }}
        </SelectItem>
      </SelectContent>
    </Select>
  </DefineMonthTemplate>

  <DefineYearTemplate v-slot="{ date }">
    <Select
      :model-value="String(date.year)"
      @update:model-value="handleYearSelect"
    >
      <SelectTrigger
        size="sm"
        aria-label="Select year"
        class="h-7 gap-1 border-border bg-background px-2 font-mono text-xs text-foreground tabular-nums cursor-pointer"
      >
        <SelectValue>
          {{ formatter.custom(toDate(date), { year: 'numeric', calendar: date.calendar.identifier }) }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent class="z-[60] max-h-56 min-w-[5.5rem] border-border-hover bg-background text-foreground shadow-xl">
        <SelectItem
          v-for="year in yearRange"
          :key="year.toString()"
          :value="String(year.year)"
          class="font-mono text-xs tabular-nums"
        >
          {{ formatter.custom(toDate(year), { year: 'numeric', calendar: year.calendar.identifier }) }}
        </SelectItem>
      </SelectContent>
    </Select>
  </DefineYearTemplate>

  <CalendarRoot
    v-slot="{ grid, weekDays, date }"
    v-bind="forwarded"
    v-model:placeholder="placeholder"
    data-slot="calendar"
    :class="cn('p-3', props.class)"
  >
    <CalendarHeader class="pt-0">
      <slot name="calendar-heading" :date="date" :month="ReuseMonthTemplate" :year="ReuseYearTemplate">
        <template v-if="layout === 'month-and-year'">
          <div class="flex items-center justify-center gap-1.5">
            <ReuseMonthTemplate :date="date" />
            <ReuseYearTemplate :date="date" />
          </div>
        </template>
        <template v-else-if="layout === 'month-only'">
          <div class="flex items-center justify-center gap-1.5">
            <ReuseMonthTemplate :date="date" />
            {{ formatter.custom(toDate(date), { year: 'numeric', calendar: date.calendar.identifier }) }}
          </div>
        </template>
        <template v-else-if="layout === 'year-only'">
          <div class="flex items-center justify-center gap-1.5">
            {{ formatter.custom(toDate(date), { month: 'short', calendar: date.calendar.identifier }) }}
            <ReuseYearTemplate :date="date" />
          </div>
        </template>
        <template v-else>
          <CalendarHeading />
        </template>
      </slot>

      <nav class="pointer-events-none flex items-center gap-1 absolute top-0 inset-x-0 justify-between">
        <CalendarPrevButton>
          <slot name="calendar-prev-icon" />
        </CalendarPrevButton>
        <CalendarNextButton>
          <slot name="calendar-next-icon" />
        </CalendarNextButton>
      </nav>
    </CalendarHeader>

    <div class="flex flex-col gap-y-4 mt-4 sm:flex-row sm:gap-x-4 sm:gap-y-0">
      <CalendarGrid v-for="month in grid" :key="month.value.toString()">
        <CalendarGridHead>
          <CalendarGridRow>
            <CalendarHeadCell
              v-for="day in weekDays" :key="day"
            >
              {{ day }}
            </CalendarHeadCell>
          </CalendarGridRow>
        </CalendarGridHead>
        <CalendarGridBody>
          <CalendarGridRow v-for="(weekDates, index) in month.rows" :key="`weekDate-${index}`" class="mt-2 w-full">
            <CalendarCell
              v-for="weekDate in weekDates"
              :key="weekDate.toString()"
              :date="weekDate"
            >
              <CalendarCellTrigger
                :day="weekDate"
                :month="month.value"
              />
            </CalendarCell>
          </CalendarGridRow>
        </CalendarGridBody>
      </CalendarGrid>
    </div>
  </CalendarRoot>
</template>
