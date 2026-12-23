<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { Toaster } from 'vue-sonner'
import { useSoundStore } from '@/stores/sound'
import { useThemeStore } from '@/stores/theme'

const themeStore = useThemeStore()
const soundStore = useSoundStore()

let cleanupSoundListeners: (() => void) | null = null

onMounted(() => {
  themeStore.initThemeListener()
  cleanupSoundListeners = soundStore.initGlobalSoundListeners()
})

onUnmounted(() => {
  cleanupSoundListeners?.()
})
</script>

<template>
  <RouterView />
  <Toaster
    position="bottom-right"
    :theme="themeStore.preference"
    :toast-options="{
      style: {
        background: 'var(--card)',
        color: 'var(--card-foreground)',
        border: '1px solid var(--border)',
      },
    }"
  />
</template>
