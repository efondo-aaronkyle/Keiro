<script setup lang="ts">
import { motion } from 'motion-v'
import { computed } from 'vue'

/**
 * Vue Bits–inspired BlurText reveal using motion-v.
 * Animates each word from subtle blur + slight vertical offset into sharp focus.
 */
const props = withDefaults(
  defineProps<{
    text: string
    delayStep?: number
    initialDelay?: number
    class?: string
  }>(),
  {
    delayStep: 0.045,
    initialDelay: 0,
    class: '',
  },
)

const words = computed<string[]>(() => props.text.split(' ').filter((w) => w.length > 0))
</script>

<template>
  <span :class="props.class" class="inline-flex flex-wrap gap-x-[0.28em]">
    <motion.span
      v-for="(word, index) in words"
      :key="`${word}-${index}`"
      :initial="{ opacity: 0, y: 8, filter: 'blur(6px)' }"
      :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
      :transition="{
        duration: 0.28,
        delay: initialDelay + index * delayStep,
        ease: 'easeOut',
      }"
      class="inline-block will-change-transform"
    >
      {{ word }}
    </motion.span>
  </span>
</template>
