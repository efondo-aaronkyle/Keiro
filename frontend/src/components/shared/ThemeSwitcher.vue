<script setup lang="ts">
import { Monitor, Moon, Sun } from 'lucide-vue-next'
import { useThemeStore, type ThemePreference } from '@/stores/theme'

const themeStore = useThemeStore()

const options: Array<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'System theme' },
  { value: 'light', label: 'Light mode' },
  { value: 'dark', label: 'Dark mode' },
]
</script>

<template>
  <div
    role="group"
    aria-label="Theme preference"
    class="inline-flex items-center gap-0.5 rounded-full border border-border bg-card p-1"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-label="option.label"
      :aria-pressed="themeStore.preference === option.value"
      :title="option.label"
      class="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150 cursor-pointer"
      :class="
        themeStore.preference === option.value
          ? 'bg-accent text-foreground'
          : 'text-muted-foreground hover:text-foreground'
      "
      @click="themeStore.setTheme(option.value)"
    >
      <Monitor v-if="option.value === 'system'" class="h-3.5 w-3.5" />
      <Sun v-else-if="option.value === 'light'" class="h-3.5 w-3.5" />
      <Moon v-else class="h-3.5 w-3.5" />
    </button>
  </div>
</template>
