<script setup lang="ts">
import { CalendarOff, Plus, Trash2 } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'
import DatePicker from '@/components/shared/DatePicker.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { ExcludedDayEntry, ExcludedDayType } from '@/db/keiro-db'
import {
  EXCLUDED_DAY_TYPES,
  formatShortScheduleDate,
  getExcludedDayTypeLabel,
  normalizeExcludedDays,
} from '@/lib/schedule'

const props = defineProps<{
  modelValue: ExcludedDayEntry[]
  todayDate: string
}>()

const emit = defineEmits<{
  (e: 'save', next: ExcludedDayEntry[]): void
}>()

const newDate = ref<string>(props.todayDate)
const newType = ref<ExcludedDayType>('holiday')
const newLabel = ref<string>('')

const activePlaceholder = computed<string>(
  () =>
    EXCLUDED_DAY_TYPES.find((item) => item.type === newType.value)?.placeholder ??
    'e.g., Thesis Defense or Holiday',
)

const sortedDays = computed<ExcludedDayEntry[]>(() => normalizeExcludedDays(props.modelValue))

const upcomingCount = computed<number>(
  () => sortedDays.value.filter((item) => item.date >= props.todayDate).length,
)

function handleAdd(): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate.value)) {
    toast.error('Please pick a valid date.')
    return
  }

  const nextEntry: ExcludedDayEntry = {
    date: newDate.value,
    type: newType.value,
    label: newLabel.value.trim(),
  }

  const updated = normalizeExcludedDays([...props.modelValue, nextEntry])
  emit('save', updated)
  newLabel.value = ''
  toast.success(
    `${getExcludedDayTypeLabel(nextEntry.type)} saved for ${formatShortScheduleDate(nextEntry.date)}.`,
  )
}

function handleRemove(entry: ExcludedDayEntry): void {
  const updated = props.modelValue.filter((item) => item.date !== entry.date)
  emit('save', updated)
  toast(`Removed ${formatShortScheduleDate(entry.date)}.`, {
    action: {
      label: 'Undo',
      onClick: () => {
        const restored = normalizeExcludedDays([...props.modelValue, entry])
        emit('save', restored)
        toast.success(`Restored ${formatShortScheduleDate(entry.date)}.`)
      },
    },
  })
}
</script>

<template>
  <section class="rounded-xl border border-border bg-card p-5 space-y-4">
    <!-- Header with Top-Right Upcoming Badge (Never Wraps Awkwardly) -->
    <div class="flex items-start justify-between gap-3 border-b border-border pb-3.5">
      <div class="flex min-w-0 items-start gap-2.5">
        <div class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
          <CalendarOff class="size-4" />
        </div>
        <div class="min-w-0 space-y-0.5">
          <h2 class="font-heading text-sm font-semibold">Holidays &amp; Excused Days</h2>
          <p class="text-xs text-muted-foreground">
            Skip holidays, school exams, or excused leaves in your finish-date estimate and protect your streak.
          </p>
        </div>
      </div>

      <Badge variant="secondary" class="shrink-0 font-mono text-[10px] tabular-nums">
        {{ upcomingCount }} upcoming
      </Badge>
    </div>

    <!-- Clean 2-Row Form (Zero Clipped Inputs or Placeholders) -->
    <div class="space-y-3">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="space-y-1.5">
          <Label for="ex-date" class="text-xs text-muted-foreground">Date</Label>
          <DatePicker id="ex-date" v-model="newDate" aria-label="Holiday or excused date" />
        </div>

        <div class="space-y-1.5">
          <Label for="ex-type" class="text-xs text-muted-foreground">Reason</Label>
          <Select v-model="newType">
            <SelectTrigger id="ex-type" aria-label="Day off reason" class="w-full bg-background text-xs cursor-pointer">
              <SelectValue placeholder="Choose reason" />
            </SelectTrigger>
            <SelectContent class="border-border bg-card text-foreground">
              <SelectItem
                v-for="item in EXCLUDED_DAY_TYPES"
                :key="item.type"
                :value="item.type"
                class="text-xs"
              >
                {{ item.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
        <div class="sm:col-span-8 space-y-1.5">
          <Label for="ex-label" class="text-xs text-muted-foreground">Note (optional)</Label>
          <Input
            id="ex-label"
            v-model="newLabel"
            type="text"
            maxlength="80"
            :placeholder="activePlaceholder"
            class="bg-background text-xs"
            @keydown.enter.prevent="handleAdd"
          />
        </div>

        <div class="sm:col-span-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="h-9 w-full cursor-pointer active:scale-[0.98]"
            @click="handleAdd"
          >
            <Plus class="h-3.5 w-3.5" />
            Add Day Off
          </Button>
        </div>
      </div>
    </div>

    <!-- Persistent Auto-Animated List Container (Zero Layout Snap on Add/Remove) -->
    <div
      v-auto-animate="{ duration: 200, easing: 'ease-out' }"
      class="rounded-lg border border-border/80 bg-background/60 overflow-hidden"
      aria-label="Marked holidays and excused days"
    >
      <template v-if="sortedDays.length > 0">
        <TooltipProvider :delay-duration="150">
          <div
            v-for="item in sortedDays"
            :key="item.date"
            class="flex items-center justify-between gap-3 border-b border-border/60 px-3 py-2.5 text-xs transition-colors last:border-b-0 hover:bg-accent/30"
          >
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <span class="font-mono font-medium text-foreground tabular-nums">
                {{ formatShortScheduleDate(item.date) }}
              </span>
              <Badge variant="outline" class="text-[10px]">
                {{ getExcludedDayTypeLabel(item.type) }}
              </Badge>
              <span
                class="font-mono text-[10px]"
                :class="item.date >= todayDate ? 'text-foreground/80' : 'text-muted-foreground/70'"
              >
                {{ item.date >= todayDate ? 'Upcoming' : 'Past' }}
              </span>
              <span v-if="item.label" class="truncate text-muted-foreground">
                · {{ item.label }}
              </span>
            </div>

            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  :aria-label="`Remove ${item.date}`"
                  class="h-7 w-7 shrink-0 text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                  @click="handleRemove(item)"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left" class="text-xs">Remove day off</TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
      </template>

      <p v-else key="empty-days" class="px-3.5 py-4 text-xs text-muted-foreground">
        No holidays or excused days added yet. Pick a date above or mark any past day on your Overview heatmap.
      </p>
    </div>

    <p class="text-[11px] text-muted-foreground">
      Saves automatically · works offline and syncs across your devices.
    </p>
  </section>
</template>
