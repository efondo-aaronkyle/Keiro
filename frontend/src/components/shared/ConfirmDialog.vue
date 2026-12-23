<script setup lang="ts">
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

withDefaults(
  defineProps<{
    open: boolean
    title: string
    description: string
    confirmLabel?: string
    cancelLabel?: string
    destructive?: boolean
  }>(),
  {
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    destructive: true,
  },
)

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'confirm'): void
}>()

function handleConfirm(): void {
  emit('confirm')
  emit('update:open', false)
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-md border-border bg-card text-foreground">
      <DialogHeader>
        <DialogTitle class="font-heading text-base font-semibold">{{ title }}</DialogTitle>
        <DialogDescription class="text-xs leading-relaxed text-muted-foreground">
          {{ description }}
        </DialogDescription>
      </DialogHeader>

      <DialogFooter class="gap-2 sm:gap-2">
        <Button type="button" variant="outline" size="sm" class="cursor-pointer" @click="emit('update:open', false)">
          {{ cancelLabel }}
        </Button>
        <Button
          type="button"
          :variant="destructive ? 'destructive' : 'default'"
          size="sm"
          class="cursor-pointer"
          @click="handleConfirm"
        >
          {{ confirmLabel }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
