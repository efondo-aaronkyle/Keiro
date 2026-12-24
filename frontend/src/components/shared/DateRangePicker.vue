<script setup lang="ts">
import { parseDate } from '@internationalized/date'
import { useMediaQuery } from '@vueuse/core'
import { Calendar as CalendarIcon } from 'lucide-vue-next'
import type { DateRange } from 'reka-ui'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RangeCalendar } from '@/components/ui/range-calendar'
import { cn } from '@/lib/utils'

export interface DateRangePreset {
  label: string
  from: string
  to: string
}

const props = withDefaults(
  defineProps<{
    from: string
    to: string
    presets?: DateRangePreset[]
    class?: string
  }>(),
  {
    presets: () => [],
    class: '',
  },
)

const emit = defineEmits<{
  (e: 'update:from', value: string): void
  (e: 'update:to', value: string): void
}>()

const open = ref<boolean>(false)
const isDesktop = useMediaQuery('(min-width: 640px)')

function safeParseDate(iso: string) {
  if (!iso) return undefined
  try {
    return parseDate(iso)
  } catch {
    return undefined
  }
}

const rangeValue = computed<DateRange>({
  get: () => ({
    start: safeParseDate(props.from),
    end: safeParseDate(props.to),
  }),
  set: (next) => {
    if (next.start) {
      emit('update:from', next.start.toString())
    }
    if (next.end) {
      emit('update:to', next.end.toString())
    }
  },
})

function formatShortDate(iso: string, includeYear: boolean): string {
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(
    'en-US',
    includeYear
      ? { month: 'short', day: 'numeric', year: 'numeric' }
      : { month: 'short', day: 'numeric' },
  )
}

const displayRange = computed<string>(() => {
  if (!props.from && !props.to) return 'Select date range'
  if (props.from && !props.to) return formatShortDate(props.from, true)
  const sameYear = props.from.slice(0, 4) === props.to.slice(0, 4)
  return `${formatShortDate(props.from, !sameYear)} – ${formatShortDate(props.to, true)}`
})

const dayCount = computed<number>(() => {
  if (!props.from || !props.to) return 0
  const start = new Date(`${props.from}T12:00:00Z`)
  const end = new Date(`${props.to}T12:00:00Z`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0
  return Math.round((end.getTime() - start.getTime()) / 86400000) + 1
})

function applyPreset(preset: DateRangePreset): void {
  emit('update:from', preset.from)
  emit('update:to', preset.to)
  open.value = false
}

function isPresetActive(preset: DateRangePreset): boolean {
  return props.from === preset.from && props.to === preset.to
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="Select export date range"
        :class="
          cn(
            'h-8 gap-2 bg-background px-3 font-mono text-xs font-normal text-foreground cursor-pointer',
            props.class,
          )
        "
      >
        <CalendarIcon class="size-3.5 shrink-0 text-muted-foreground" />
        <span class="tabular-nums">{{ displayRange }}</span>
      </Button>
    </PopoverTrigger>

    <PopoverContent
      align="end"
      side="bottom"
      :side-offset="6"
      :collision-padding="12"
      class="w-auto max-h-(--reka-popover-content-available-height) overflow-y-auto p-0 border-border bg-card"
    >
      <div class="flex flex-col sm:flex-row">
        <!-- Quick Presets Sidebar (left column on desktop saves vertical height & prevents clipping) -->
        <div
          v-if="presets.length > 0"
          class="flex flex-wrap gap-1 border-b border-border p-2.5 sm:w-32 sm:flex-col sm:border-r sm:border-b-0"
        >
          <p class="hidden sm:block px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Quick range
          </p>
          <button
            v-for="preset in presets"
            :key="preset.label"
            type="button"
            class="rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer"
            :class="
              isPresetActive(preset)
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            "
            @click="applyPreset(preset)"
          >
            {{ preset.label }}
          </button>
        </div>

        <div class="flex flex-col">
          <!-- Monochrome 1 or 2 Month RangeCalendar -->
          <RangeCalendar
            v-model="rangeValue"
            :number-of-months="isDesktop ? 2 : 1"
            initial-focus
          />

          <!-- Summary Footer -->
          <div class="flex items-center justify-between gap-3 border-t border-border px-3 py-2">
            <span class="font-mono text-[11px] text-muted-foreground tabular-nums">
              {{ dayCount > 0 ? `${dayCount} ${dayCount === 1 ? 'day' : 'days'} selected` : 'Pick start & end date' }}
            </span>
            <Button type="button" size="sm" class="h-7 px-3 text-xs cursor-pointer" @click="open = false">
              Done
            </Button>
          </div>
        </div>
      </div>
    </PopoverContent>
  </Popover>
</template>
