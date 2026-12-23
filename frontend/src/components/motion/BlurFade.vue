<script setup lang="ts">
import { motion } from 'motion-v'

withDefaults(
  defineProps<{
    delay?: number
    yOffset?: number
  }>(),
  {
    delay: 0,
    yOffset: 6,
  },
)
</script>

<template>
  <motion.div
    :initial="{ opacity: 0, y: yOffset }"
    :animate="{ opacity: 1, y: 0 }"
    :transition="{ duration: 0.18, delay, ease: 'easeOut' }"
  >
    <slot />
  </motion.div>
</template>
