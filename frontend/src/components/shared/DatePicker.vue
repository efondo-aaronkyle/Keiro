<script setup lang="ts">
import {
  getLocalTimeZone,
  parseDate,
  today,
  type DateValue,
} from '@internationalized/date'
import { Calendar as CalendarIcon } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    modelValue: string
    id?: string
    ariaLabel?: string
    placeholder?: string
    clearable?: boolean
    class?: string
  }>(),
  {
    id: undefined,
    ariaLabel: undefined,
    placeholder: 'Pick a date',
    clearable: false,
    class: '',
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const open = ref<boolean>(false)

const calendarValue = computed<DateValue | undefined>({
  get: () => {
    if (!props.modelValue) return undefined
    try {
      return parseDate(props.modelValue)
    } catch {
      return undefined
    }
  },
  set: (next) => {
    emit('update:modelValue', next ? next.toString() : '')
    open.value = false
  },
})

const displayLabel = computed<string>(() => {
  if (!props.modelValue) return props.placeholder
  const d = new Date(`${props.modelValue}T12:00:00`)
  if (Number.isNaN(d.getTime())) return props.modelValue
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
})

function selectToday(): void {
  const now = today(getLocalTimeZone())
  emit('update:modelValue', now.toString())
  open.value = false
}

function clearDate(): void {
  emit('update:modelValue', '')
  open.value = false
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        :id="id"
        type="button"
        variant="outline"
        :aria-label="ariaLabel"
        :class="
          cn(
            'h-9 w-full justify-start gap-2 bg-background px-3 text-left font-mono text-xs font-normal cursor-pointer',
            !modelValue && 'text-muted-foreground',
            props.class,
          )
        "
      >
        <CalendarIcon class="size-3.5 shrink-0 text-muted-foreground" />
        <span class="truncate tabular-nums">{{ displayLabel }}</span>
      </Button>
    </PopoverTrigger>

    <PopoverContent
      align="start"
      :collision-padding="12"
      class="w-auto max-h-(--reka-popover-content-available-height) overflow-y-auto p-0 border-border bg-card"
    >
      <Calendar v-model="calendarValue" layout="month-and-year" initial-focus />

      <div class="flex items-center justify-between border-t border-border px-3 py-2">
        <button
          v-if="clearable && modelValue"
          type="button"
          class="text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
          @click="clearDate"
        >
          Clear
        </button>
        <span v-else class="text-[11px] text-muted-foreground">Select a date</span>

        <button
          type="button"
          class="text-xs font-medium text-foreground transition-colors hover:underline cursor-pointer"
          @click="selectToday"
        >
          Today
        </button>
      </div>
    </PopoverContent>
  </Popover>
</template>
