<script setup lang="ts">
import { Clock } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    modelValue: string
    id?: string
    ariaLabel?: string
    class?: string
  }>(),
  {
    id: undefined,
    ariaLabel: undefined,
    class: '',
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const open = ref<boolean>(false)

const hours12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const baseMinutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

const parsed = computed<{ hour12: number; minute: number; period: 'AM' | 'PM' }>(() => {
  const [rawH, rawM] = props.modelValue.split(':')
  const h24 = Number(rawH)
  const m = Number(rawM)
  if (Number.isNaN(h24) || Number.isNaN(m)) {
    return { hour12: 9, minute: 0, period: 'AM' }
  }
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM'
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12
  return { hour12, minute: Math.min(59, Math.max(0, m)), period }
})

const minuteOptions = computed<number[]>(() => {
  if (baseMinutes.includes(parsed.value.minute)) {
    return baseMinutes
  }
  return [...baseMinutes, parsed.value.minute].sort((a, b) => a - b)
})

const displayLabel = computed<string>(() => {
  const hh = String(parsed.value.hour12).padStart(2, '0')
  const mm = String(parsed.value.minute).padStart(2, '0')
  return `${hh}:${mm} ${parsed.value.period}`
})

function updateTime(hour12: number, minute: number, period: 'AM' | 'PM'): void {
  let h24 = hour12 % 12
  if (period === 'PM') h24 += 12
  const hh = String(h24).padStart(2, '0')
  const mm = String(minute).padStart(2, '0')
  emit('update:modelValue', `${hh}:${mm}`)
}

function setNow(): void {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  emit('update:modelValue', `${hh}:${mm}`)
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
            'h-9 w-full justify-start gap-2 bg-background px-3 text-left font-mono text-xs font-normal text-foreground cursor-pointer',
            props.class,
          )
        "
      >
        <Clock class="size-3.5 shrink-0 text-muted-foreground" />
        <span class="tabular-nums">{{ displayLabel }}</span>
      </Button>
    </PopoverTrigger>

    <PopoverContent
      align="start"
      :collision-padding="12"
      class="w-auto max-h-(--reka-popover-content-available-height) overflow-y-auto p-0 border-border bg-card text-foreground"
    >
      <div class="grid grid-cols-3 divide-x divide-border">
        <!-- Hour Column -->
        <div class="py-2 pl-2 pr-1">
          <p class="mb-1.5 pr-1.5 text-center font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Hr
          </p>
          <ScrollArea class="h-48">
            <div class="flex flex-col gap-0.5 pr-2.5">
              <button
                v-for="hr in hours12"
                :key="hr"
                type="button"
                class="h-7 w-12 rounded-md font-mono text-xs tabular-nums transition-colors cursor-pointer"
                :class="
                  parsed.hour12 === hr
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'text-foreground hover:bg-accent'
                "
                @click="updateTime(hr, parsed.minute, parsed.period)"
              >
                {{ String(hr).padStart(2, '0') }}
              </button>
            </div>
          </ScrollArea>
        </div>

        <!-- Minute Column -->
        <div class="py-2 pl-2 pr-1">
          <p class="mb-1.5 pr-1.5 text-center font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Min
          </p>
          <ScrollArea class="h-48">
            <div class="flex flex-col gap-0.5 pr-2.5">
              <button
                v-for="min in minuteOptions"
                :key="min"
                type="button"
                class="h-7 w-12 rounded-md font-mono text-xs tabular-nums transition-colors cursor-pointer"
                :class="
                  parsed.minute === min
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'text-foreground hover:bg-accent'
                "
                @click="updateTime(parsed.hour12, min, parsed.period)"
              >
                {{ String(min).padStart(2, '0') }}
              </button>
            </div>
          </ScrollArea>
        </div>

        <!-- AM / PM Column -->
        <div class="p-2">
          <p class="mb-1.5 text-center font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            AM/PM
          </p>
          <div class="flex flex-col gap-1">
            <button
              v-for="p in (['AM', 'PM'] as const)"
              :key="p"
              type="button"
              class="h-8 w-12 rounded-md font-mono text-xs font-medium transition-colors cursor-pointer"
              :class="
                parsed.period === p
                  ? 'bg-primary font-semibold text-primary-foreground'
                  : 'text-foreground hover:bg-accent'
              "
              @click="updateTime(parsed.hour12, parsed.minute, p)"
            >
              {{ p }}
            </button>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-border px-3 py-2">
        <button
          type="button"
          class="text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
          @click="setNow"
        >
          Now
        </button>
        <Button type="button" size="sm" class="h-7 px-3 text-xs cursor-pointer" @click="open = false">
          Done
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
