<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import { computed } from 'vue'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    label?: string
    collapsed?: boolean
    kbds?: string[]
    class?: string
  }>(),
  {
    label: 'Search...',
    collapsed: false,
    kbds: undefined,
    class: '',
  },
)

const emit = defineEmits<{ (e: 'click'): void }>()

const isMac = computed<boolean>(() =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent),
)

const resolvedKbds = computed<string[]>(() => {
  if (props.kbds && props.kbds.length > 0) {
    return props.kbds
  }
  return [isMac.value ? '⌘' : 'Ctrl', 'K']
})
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="collapsed ? `${label} (${resolvedKbds.join('+')})` : undefined"
    :class="
      cn(
        'group inline-flex items-center rounded-xl border-[1.5px] border-ink/80 bg-card text-xs text-muted-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)] transition-all duration-150 hover:border-ink hover:text-foreground active:translate-x-[1px] active:translate-y-[1px] active:shadow-none focus-visible:outline-2 focus-visible:outline-ring cursor-pointer',
        collapsed ? 'h-9 w-9 justify-center p-0' : 'h-9 w-full justify-between gap-2 px-3',
        props.class,
      )
    "
    @click="emit('click')"
  >
    <span class="flex items-center gap-2 min-w-0">
      <Search class="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:scale-105" />
      <span v-if="!collapsed" class="truncate">{{ label }}</span>
    </span>

    <span v-if="!collapsed" class="flex items-center gap-1 shrink-0">
      <kbd
        v-for="key in resolvedKbds"
        :key="key"
        class="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-background px-1.5 font-mono text-[11px] font-medium text-muted-foreground"
      >
        {{ key }}
      </kbd>
    </span>
  </button>
</template>
