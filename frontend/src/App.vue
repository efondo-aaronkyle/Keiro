<script setup lang="ts">
import { onMounted } from 'vue'
import { Toaster } from 'vue-sonner'
import { useThemeStore } from '@/stores/theme'

const themeStore = useThemeStore()

onMounted(() => {
  themeStore.initThemeListener()
})
</script>

<template>
  <RouterView />
  <Toaster position="bottom-right" />
</template>
