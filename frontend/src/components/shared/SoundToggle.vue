<script setup lang="ts">
import { Volume2, VolumeX } from 'lucide-vue-next'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { useSoundStore } from '@/stores/sound'

withDefaults(
  defineProps<{
    compact?: boolean
  }>(),
  {
    compact: false,
  },
)

const soundStore = useSoundStore()

const label = computed<string>(() =>
  soundStore.enabled ? 'Sound effects: On (click to mute)' : 'Sound effects: Muted (click to enable)',
)
</script>

<template>
  <button
    type="button"
    data-sound-toggle="true"
    :aria-label="label"
    :aria-pressed="soundStore.enabled"
    :title="label"
    class="inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-card transition-colors duration-150 cursor-pointer active:scale-[0.95]"
    :class="[
      compact ? 'h-8 w-8' : 'h-10 w-10',
      soundStore.enabled
        ? 'text-foreground hover:border-foreground/30 hover:bg-accent/60'
        : 'text-muted-foreground hover:border-foreground/30 hover:text-foreground',
    ]"
    @click="soundStore.toggle()"
  >
    <motion.span
      :key="soundStore.enabled ? 'on' : 'off'"
      :initial="{ scale: 0.78, opacity: 0 }"
      :animate="{ scale: 1, opacity: 1 }"
      :transition="{ type: 'spring', stiffness: 460, damping: 28 }"
      class="inline-flex items-center justify-center"
    >
      <Volume2 v-if="soundStore.enabled" class="size-4" />
      <VolumeX v-else class="size-4" />
    </motion.span>
  </button>
</template>
