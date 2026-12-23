<script setup lang="ts">
import {
  CheckSquare,
  Clock,
  Code2,
  LayoutGrid,
  LogOut,
  Settings,
} from 'lucide-vue-next'
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CommandPalette from '@/components/shared/CommandPalette.vue'
import ContentSearchButton from '@/components/shared/ContentSearchButton.vue'
import SyncStatusBadge from '@/components/shared/SyncStatusBadge.vue'
import ThemeSwitcher from '@/components/shared/ThemeSwitcher.vue'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { useTimerStore } from '@/stores/timer'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const syncStore = useSyncStore()
const timerStore = useTimerStore()

const paletteOpen = ref<boolean>(false)

const navItems = [
  { to: '/', label: 'Overview', shortLabel: 'Home', icon: LayoutGrid },
  { to: '/dtr', label: 'OJT & DTR', shortLabel: 'DTR', icon: Clock },
  { to: '/standups', label: 'Standups', shortLabel: 'Standup', icon: CheckSquare },
  { to: '/notes', label: 'Bug & TIL', shortLabel: 'Notes', icon: Code2 },
  { to: '/settings', label: 'Settings', shortLabel: 'Config', icon: Settings },
]

function onGlobalKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    paletteOpen.value = !paletteOpen.value
  }
}

async function handleLogout(): Promise<void> {
  await authStore.logout()
  await router.push('/login')
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
  syncStore.initLifecycleListeners()
  void timerStore.hydrateActiveShift()
  void authStore.hydrateSession()
  void syncStore.syncNow()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground keiro-dot-grid flex flex-col md:flex-row">
    <!-- Desktop Sidebar (lg+) & iPad Icon Rail (md..lg) -->
    <aside
      class="hidden md:flex md:w-16 lg:w-60 shrink-0 flex-col justify-between border-r border-border bg-background/95 px-2.5 lg:px-4 py-5"
    >
      <div class="space-y-6">
        <div class="flex items-center justify-center lg:justify-start gap-2.5 px-1">
          <div
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card font-heading text-sm font-bold"
          >
            K
          </div>
          <div class="hidden lg:block">
            <p class="font-heading text-sm font-semibold leading-none tracking-tight">Keiro</p>
            <p class="mt-1 text-xs text-muted-foreground">OJT Fieldbook</p>
          </div>
        </div>

        <!-- Nuxt UI ContentSearchButton pattern: full on Desktop, collapsed icon on iPad rail -->
        <div class="flex justify-center">
          <ContentSearchButton
            label="Search..."
            class="hidden lg:inline-flex"
            @click="paletteOpen = true"
          />
          <ContentSearchButton
            collapsed
            label="Search..."
            class="inline-flex lg:hidden"
            @click="paletteOpen = true"
          />
        </div>

        <nav class="space-y-1" aria-label="Primary navigation">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            :title="item.label"
            class="flex items-center justify-center lg:justify-start gap-3 rounded-lg px-2.5 py-2.5 text-sm transition-colors"
            :class="
              route.path === item.to
                ? 'bg-accent font-medium text-foreground'
                : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
            "
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" />
            <span class="hidden lg:inline">{{ item.label }}</span>
          </RouterLink>
        </nav>
      </div>

      <div class="space-y-4 border-t border-border pt-4">
        <div class="flex justify-center lg:justify-start">
          <ThemeSwitcher />
        </div>

        <div class="flex items-center justify-center lg:justify-between gap-2">
          <div class="hidden lg:block min-w-0">
            <p class="truncate text-xs font-medium text-foreground">
              {{ authStore.user?.name ?? 'Intern' }}
            </p>
            <p class="truncate text-xs text-muted-foreground">
              {{ authStore.user?.email }}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Log out"
            title="Log out"
            class="shrink-0 text-muted-foreground hover:text-foreground cursor-pointer"
            @click="handleLogout"
          >
            <LogOut class="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </aside>

    <!-- Main Column -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Top Bar -->
      <header
        class="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-3.5 backdrop-blur-xs sm:px-6"
      >
        <div class="flex items-center gap-2.5 md:hidden">
          <div
            class="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card font-heading text-xs font-bold"
          >
            K
          </div>
          <span class="font-heading text-sm font-semibold">Keiro</span>
        </div>

        <div class="hidden md:block text-xs font-mono text-muted-foreground">
          {{ authStore.user?.internship_profile?.company_name || 'Personal Workspace' }}
        </div>

        <div class="flex items-center gap-2">
          <ContentSearchButton
            collapsed
            label="Search..."
            class="md:hidden h-8 w-8"
            @click="paletteOpen = true"
          />
          <RouterLink
            v-if="timerStore.isClockedIn"
            to="/dtr"
            class="inline-flex items-center gap-1.5 rounded-full border border-foreground/30 bg-card px-2.5 py-1 font-mono text-xs font-medium text-foreground tabular-nums"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-status-synced animate-pulse" />
            {{ timerStore.formattedElapsed }}
          </RouterLink>
          <SyncStatusBadge />
          <div class="md:hidden">
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <!-- Route Content -->
      <main class="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 md:pb-8 sm:px-6">
        <RouterView />
      </main>
    </div>

    <!-- Mobile Bottom Navigation Bar (iOS PWA safe-area ready) -->
    <nav
      aria-label="Mobile navigation"
      class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xs md:hidden"
    >
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg text-[11px] transition-colors"
        :class="route.path === item.to ? 'text-foreground font-semibold' : 'text-muted-foreground'"
      >
        <component :is="item.icon" class="h-4 w-4" />
        <span>{{ item.shortLabel }}</span>
      </RouterLink>
    </nav>

    <CommandPalette :open="paletteOpen" @close="paletteOpen = false" />
  </div>
</template>
