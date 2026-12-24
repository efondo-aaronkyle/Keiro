<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import CountUp from '@/components/motion/CountUp.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import { Badge } from '@/components/ui/badge'

defineProps<{
  label: string
  to?: string
  value?: string
  numericValue?: number
  formatter?: (val: number) => string
  suffix?: string
  badge?: string
  summary?: string
  hint?: string
  progressPercent?: number
}>()
</script>

<template>
  <SpotlightCard class="group h-full bg-gradient-to-t from-card via-card to-card/60">
    <component
      :is="to ? 'RouterLink' : 'div'"
      :to="to"
      class="flex h-full flex-col justify-between gap-4 p-4 sm:p-5"
      :class="to ? 'cursor-pointer focus-visible:outline-none' : ''"
    >
      <!-- Top Row: Muted Label + dashboard-01 Status Badge Pill -->
      <div class="flex items-start justify-between gap-2">
        <span class="text-xs font-medium text-muted-foreground leading-snug">
          {{ label }}
        </span>

        <Badge
          v-if="badge"
          variant="outline"
          class="shrink-0 gap-1 rounded-md border-border bg-background/70 px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground tabular-nums"
        >
          <slot name="icon" />
          <span>{{ badge }}</span>
        </Badge>
        <span v-else class="flex items-center gap-1 text-muted-foreground">
          <slot name="icon" />
        </span>
      </div>

      <!-- Hero KPI Value -->
      <div class="space-y-2">
        <p class="font-mono text-2xl sm:text-[1.65rem] font-semibold leading-none tracking-tight tabular-nums">
          <template v-if="typeof numericValue === 'number'">
            <CountUp :to="numericValue" :formatter="formatter" />
            <span v-if="suffix" class="ml-1.5 text-sm font-normal text-muted-foreground">{{ suffix }}</span>
          </template>
          <template v-else>
            {{ value }}
          </template>
        </p>

        <div
          v-if="typeof progressPercent === 'number'"
          class="h-1 w-full overflow-hidden rounded-full bg-accent"
        >
          <div
            class="h-full rounded-full bg-foreground transition-all duration-300"
            :style="{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }"
          />
        </div>
      </div>

      <!-- dashboard-01 2-Line Footer Hierarchy -->
      <div v-if="summary || hint" class="space-y-0.5">
        <p
          v-if="summary"
          class="flex items-center gap-1 text-xs font-medium text-foreground leading-snug"
        >
          <span class="truncate">{{ summary }}</span>
          <ArrowUpRight
            v-if="to"
            class="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
          />
        </p>
        <p v-if="hint" class="font-mono text-[11px] text-muted-foreground tabular-nums truncate">
          {{ hint }}
        </p>
      </div>
    </component>
  </SpotlightCard>
</template>
