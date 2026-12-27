<script setup lang="ts">
import { Check, ChevronDown, Copy, MessageSquareShare } from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed, onUnmounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { LocalStandupEntry } from '@/db/keiro-db'
import {
  formatStandupForChat,
  getStandupFormatLabel,
  preferredStandupFormat,
  setPreferredStandupFormat,
  STANDUP_SHARE_FORMATS,
  type StandupShareFormat,
} from '@/lib/standup-formatter'

const props = defineProps<{
  entry: LocalStandupEntry
}>()

const open = ref<boolean>(false)
const copied = ref<boolean>(false)
let copiedTimer: number | null = null
let closeTimer: number | null = null

const previewText = computed<string>(() =>
  formatStandupForChat(props.entry, preferredStandupFormat.value),
)

const activeOption = computed(
  () =>
    STANDUP_SHARE_FORMATS.find((item) => item.id === preferredStandupFormat.value) ??
    STANDUP_SHARE_FORMATS[0]!,
)

function selectFormat(format: StandupShareFormat): void {
  setPreferredStandupFormat(format)
}

async function handleCopy(): Promise<void> {
  await navigator.clipboard.writeText(previewText.value)
  copied.value = true
  toast.success(`Copied for ${getStandupFormatLabel(preferredStandupFormat.value)}.`)

  if (copiedTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(copiedTimer)
  }
  if (closeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(closeTimer)
  }

  if (typeof window !== 'undefined') {
    closeTimer = window.setTimeout(() => {
      open.value = false
      closeTimer = null
    }, 520)

    copiedTimer = window.setTimeout(() => {
      copied.value = false
      copiedTimer = null
    }, 1800)
  }
}

onUnmounted(() => {
  if (copiedTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(copiedTimer)
    copiedTimer = null
  }
  if (closeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(closeTimer)
    closeTimer = null
  }
})
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="h-7 min-w-[126px] justify-center gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        :class="open ? 'border-foreground/30 bg-accent/70 text-foreground' : ''"
      >
        <Check v-if="copied" class="h-3 w-3 text-status-synced" />
        <MessageSquareShare v-else class="h-3 w-3" />
        <span>{{ copied ? 'Copied' : 'Copy for Chat' }}</span>
        <ChevronDown
          class="h-3 w-3 opacity-70 transition-transform duration-150"
          :class="open ? 'rotate-180' : ''"
          aria-hidden="true"
        />
      </Button>
    </PopoverTrigger>

    <PopoverContent
      side="bottom"
      align="end"
      :side-offset="6"
      :collision-padding="{ top: 68, bottom: 12, left: 12, right: 12 }"
      aria-label="Copy standup for team chat"
      class="w-[324px] sm:w-[364px] border-border bg-card p-3.5 text-foreground shadow-xl"
    >
      <div class="space-y-3">
        <div class="space-y-0.5">
          <p class="font-heading text-xs font-semibold text-foreground">
            Copy for Team Chat
          </p>
          <p class="text-[11px] leading-snug text-muted-foreground">
            {{ activeOption.description }}
          </p>
        </div>

        <!-- Format Switcher with motion-v gliding active highlight -->
        <div
          class="grid grid-cols-4 gap-0.5 rounded-lg border border-border bg-background p-0.5"
          role="tablist"
          aria-label="Chat format"
        >
          <button
            v-for="fmt in STANDUP_SHARE_FORMATS"
            :key="fmt.id"
            type="button"
            role="tab"
            :aria-selected="preferredStandupFormat === fmt.id"
            class="relative rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer"
            :class="
              preferredStandupFormat === fmt.id
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="selectFormat(fmt.id)"
          >
            <motion.span
              v-if="preferredStandupFormat === fmt.id"
              :layout-id="`keiro-standup-fmt-${entry.id}`"
              :transition="{ type: 'spring', stiffness: 460, damping: 35 }"
              class="absolute inset-0 rounded-md bg-accent"
            />
            <span class="relative z-10">{{ fmt.shortLabel }}</span>
          </button>
        </div>

        <!-- Zero-Blank Live Formatted Preview inside shadcn-vue ScrollArea -->
        <ScrollArea
          type="auto"
          class="rounded-lg border border-border/80 bg-background/80 [&_[data-slot=scroll-area-viewport]]:max-h-48"
        >
          <motion.div
            :key="preferredStandupFormat"
            :initial="{ opacity: 0.55, y: 3 }"
            :animate="{ opacity: 1, y: 0 }"
            :transition="{ duration: 0.12, ease: 'easeOut' }"
          >
            <pre class="whitespace-pre-wrap break-words p-2.5 font-mono text-[11px] leading-snug text-foreground/90">{{ previewText }}</pre>
          </motion.div>
        </ScrollArea>

        <Button
          type="button"
          size="sm"
          class="w-full cursor-pointer active:scale-[0.98]"
          @click="handleCopy"
        >
          <Check v-if="copied" class="h-3.5 w-3.5" />
          <Copy v-else class="h-3.5 w-3.5" />
          {{ copied ? 'Copied!' : `Copy for ${activeOption.label}` }}
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
