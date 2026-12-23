<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "cn"
import { ScrollArea } from "@/components/ui/scroll-area"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <ScrollArea data-slot="table-container" orientation="horizontal" class="relative w-full">
    <table data-slot="table" :class="cn('w-full caption-bottom text-sm', props.class)">
      <slot />
    </table>
  </ScrollArea>
</template>
