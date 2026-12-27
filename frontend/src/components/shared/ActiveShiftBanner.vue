<script setup lang="ts">
import { Coffee, Play, Square } from 'lucide-vue-next'
import { AnimatePresence, motion } from 'motion-v'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/components/ui/number-field'
import { useAuthStore } from '@/stores/auth'
import { useTimerStore } from '@/stores/timer'

const emit = defineEmits<{ (e: 'clocked-out'): void }>()

const authStore = useAuthStore()
const timerStore = useTimerStore()

const clockOutDialogOpen = ref<boolean>(false)
const summaryNote = ref<string>('')
const breakMinutes = ref<number>(0)

const clockInLabel = computed<string>(() => {
  const iso = timerStore.activeShift?.clock_in_at
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
})

function handleTakeBreak(): void {
  if (timerStore.startBreak()) {
    toast.success('Break started. Work timer paused.')
  }
}

function handleResumeWork(): void {
  if (timerStore.resumeWork()) {
    toast.success('Back to work. Break time saved to this shift.')
  }
}

function openClockOutDialog(): void {
  summaryNote.value = ''
  breakMinutes.value = timerStore.usedLiveBreaks
    ? timerStore.recordedBreakMinutes
    : (timerStore.activeShift?.break_minutes ??
      authStore.user?.internship_profile?.default_break_minutes ??
      60)
  clockOutDialogOpen.value = true
}

async function handleConfirmClockOut(): Promise<void> {
  await timerStore.clockOut(summaryNote.value, breakMinutes.value)
  clockOutDialogOpen.value = false
  summaryNote.value = ''
  toast.success('Shift saved to your Daily Time Record.')
  emit('clocked-out')
}
</script>

<template>
  <AnimatePresence>
    <motion.div
      v-if="timerStore.isClockedIn"
      :initial="{ opacity: 0, y: -8, scale: 0.99 }"
      :animate="{ opacity: 1, y: 0, scale: 1 }"
      :exit="{ opacity: 0, y: -6, scale: 0.99 }"
      :transition="{ duration: 0.2, ease: 'easeOut' }"
    >
      <SpotlightCard
        class="bg-gradient-to-r from-card via-card to-card/70 transition-colors duration-200"
        :class="timerStore.isOnBreak ? 'border-status-pending/45' : 'border-foreground/30'"
      >
        <div class="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <!-- Live Status & Plain-English Summary -->
          <div class="space-y-0.5 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="relative flex h-2.5 w-2.5 items-center justify-center">
                <span
                  class="absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping motion-reduce:animate-none"
                  :class="timerStore.isOnBreak ? 'bg-status-pending' : 'bg-status-synced'"
                />
                <span
                  class="relative inline-flex h-2.5 w-2.5 rounded-full"
                  :class="timerStore.isOnBreak ? 'bg-status-pending' : 'bg-status-synced'"
                />
              </span>
              <span class="font-heading text-sm font-semibold text-foreground">
                {{ timerStore.isOnBreak ? 'On Break' : 'Shift in Progress' }}
              </span>
              <Badge
                v-if="!timerStore.isOnBreak && timerStore.totalBreakSeconds > 0"
                variant="secondary"
                class="font-mono text-[10px] tabular-nums"
              >
                Total break · {{ timerStore.formattedTotalBreak }}
              </Badge>
            </div>

            <p class="text-xs text-muted-foreground">
              <template v-if="timerStore.isOnBreak">
                Work time paused at
                <span class="font-mono font-medium text-foreground tabular-nums">
                  {{ timerStore.formattedElapsed }}
                </span>
              </template>
              <template v-else>
                Clocked in at {{ clockInLabel }}
                <template v-if="timerStore.breakCount > 0">
                  · {{ timerStore.breakCount }} {{ timerStore.breakCount === 1 ? 'break' : 'breaks' }} logged
                </template>
              </template>
            </p>
          </div>

          <!-- Single Clear Live Hero Clock + Anchored Controls -->
          <div class="flex flex-wrap items-center gap-2.5 sm:justify-end">
            <div class="mr-1 min-w-[104px] text-left sm:text-right">
              <Transition name="keiro-page" mode="out-in">
                <div v-if="timerStore.isOnBreak" key="break-clock">
                  <p class="text-[10px] uppercase tracking-wider text-status-pending">
                    Break Time
                  </p>
                  <p class="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
                    {{ timerStore.formattedTotalBreak }}
                  </p>
                </div>
                <div v-else key="work-clock">
                  <p class="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Work Time
                  </p>
                  <p class="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
                    {{ timerStore.formattedElapsed }}
                  </p>
                </div>
              </Transition>
            </div>

            <Transition name="keiro-page" mode="out-in">
              <Button
                v-if="!timerStore.isOnBreak"
                key="take-break"
                type="button"
                variant="outline"
                size="sm"
                class="min-w-[136px] cursor-pointer active:scale-[0.98]"
                @click="handleTakeBreak"
              >
                <Coffee class="h-3.5 w-3.5" />
                Take Break
              </Button>
              <Button
                v-else
                key="resume-work"
                type="button"
                variant="default"
                size="sm"
                class="min-w-[136px] cursor-pointer active:scale-[0.98]"
                @click="handleResumeWork"
              >
                <Play class="h-3.5 w-3.5" />
                Resume Work
              </Button>
            </Transition>

            <Button
              type="button"
              :variant="timerStore.isOnBreak ? 'outline' : 'default'"
              size="sm"
              class="cursor-pointer active:scale-[0.98]"
              @click="openClockOutDialog"
            >
              <Square class="h-3.5 w-3.5" />
              Clock Out
            </Button>
          </div>
        </div>
      </SpotlightCard>
    </motion.div>
  </AnimatePresence>

  <!-- Quick Clock-Out Dialog -->
  <Dialog v-model:open="clockOutDialogOpen">
    <DialogContent class="sm:max-w-md border-border bg-card text-foreground">
      <DialogHeader>
        <DialogTitle class="font-heading text-base font-semibold">Clock Out &amp; Save Shift</DialogTitle>
        <DialogDescription class="text-xs text-muted-foreground">
          {{
            timerStore.usedLiveBreaks
              ? `Your live break time (${timerStore.recordedBreakMinutes}m) is filled in automatically.`
              : 'Add a quick note and confirm your break time before saving.'
          }}
        </DialogDescription>
      </DialogHeader>

      <form class="space-y-4" @submit.prevent="handleConfirmClockOut">
        <div class="space-y-1.5">
          <Label for="ov-co-summary" class="text-xs text-muted-foreground">What did you work on?</Label>
          <Input
            id="ov-co-summary"
            v-model="summaryNote"
            type="text"
            placeholder="Brief note of what you accomplished..."
            class="bg-background"
          />
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <Label for="ov-co-break" class="text-xs text-muted-foreground">Break (minutes)</Label>
            <span class="font-mono text-[11px] text-muted-foreground">
              {{ timerStore.usedLiveBreaks ? 'Auto-tracked' : 'Default' }}
            </span>
          </div>
          <NumberField id="ov-co-break" v-model="breakMinutes" :min="0" :max="480" :step="5">
            <NumberFieldContent>
              <NumberFieldDecrement class="cursor-pointer" />
              <NumberFieldInput class="bg-background font-mono text-xs tabular-nums" />
              <NumberFieldIncrement class="cursor-pointer" />
            </NumberFieldContent>
          </NumberField>
        </div>

        <DialogFooter class="gap-2 sm:gap-2">
          <Button type="button" variant="outline" size="sm" class="cursor-pointer" @click="clockOutDialogOpen = false">
            Cancel
          </Button>
          <Button type="submit" size="sm" class="cursor-pointer">
            <Square class="h-3.5 w-3.5" />
            Clock Out &amp; Save
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
