<script setup lang="ts">
import {
  Award,
  CheckSquare,
  Clock,
  Code2,
  FileText,
  LayoutGrid,
  ListTodo,
  LogOut,
  Monitor,
  Moon,
  Search,
  Settings,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-vue-next'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DotGridBackdrop from '@/components/motion/DotGridBackdrop.vue'
import CommandPalette from '@/components/shared/CommandPalette.vue'
import ContentSearchButton from '@/components/shared/ContentSearchButton.vue'
import SoundToggle from '@/components/shared/SoundToggle.vue'
import SyncStatusBadge from '@/components/shared/SyncStatusBadge.vue'
import ThemeSwitcher from '@/components/shared/ThemeSwitcher.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useAuthStore } from '@/stores/auth'
import { useSoundStore } from '@/stores/sound'
import { useSyncStore } from '@/stores/sync'
import { useThemeStore, type ThemePreference } from '@/stores/theme'
import { useTimerStore } from '@/stores/timer'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const soundStore = useSoundStore()
const syncStore = useSyncStore()
const themeStore = useThemeStore()
const timerStore = useTimerStore()

const paletteOpen = ref<boolean>(false)

const dailyNavItems = [
  { to: '/', label: 'Overview', shortLabel: 'Home', icon: LayoutGrid },
  { to: '/dtr', label: 'Daily Time Record', shortLabel: 'Time', icon: Clock },
  { to: '/tasks', label: 'Tasks', shortLabel: 'Tasks', icon: ListTodo },
  { to: '/standups', label: 'Standups', shortLabel: 'Standup', icon: CheckSquare },
  { to: '/notes', label: 'Notes', shortLabel: 'Notes', icon: Code2 },
]

const reportNavItems = [
  { to: '/reports', label: 'Weekly Report', shortLabel: 'Report', icon: FileText },
  { to: '/summary', label: 'Internship Summary', shortLabel: 'Summary', icon: Award },
]

const mobileTabItems = dailyNavItems

const systemNavItems = [
  { to: '/settings', label: 'Settings', shortLabel: 'Config', icon: Settings },
]

const allNavItems = [...dailyNavItems, ...reportNavItems, ...systemNavItems]

const activePageLabel = computed<string>(() => {
  const match = allNavItems.find((item) => item.to === route.path)
  return match?.label ?? 'Overview'
})

const userInitial = computed<string>(() => {
  const name = authStore.user?.name?.trim()
  return name ? name.charAt(0).toUpperCase() : 'K'
})

const themeTooltip = computed<string>(() => {
  if (themeStore.preference === 'system') return 'Theme: System (click to cycle)'
  if (themeStore.preference === 'light') return 'Theme: Light (click to cycle)'
  return 'Theme: Dark (click to cycle)'
})

const soundTooltip = computed<string>(() =>
  soundStore.enabled ? 'Sound effects: On (click to mute)' : 'Sound effects: Muted (click to enable)',
)

function cycleTheme(): void {
  const order: ThemePreference[] = ['system', 'light', 'dark']
  const currentIdx = order.indexOf(themeStore.preference)
  const next = order[(currentIdx + 1) % order.length] ?? 'dark'
  themeStore.setTheme(next)
}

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
  <SidebarProvider :default-open="true">
    <!-- dashboard-01 Inset Sidebar with Centered Icon-Only Collapse -->
    <Sidebar variant="inset" collapsible="icon">
      <!-- Brand Header: Logo stays visible and dead-center when collapsed -->
      <SidebarHeader class="pt-3 pb-2 group-data-[collapsible=icon]:items-center">
        <SidebarMenu class="group-data-[collapsible=icon]:items-center">
          <SidebarMenuItem class="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <SidebarMenuButton
              size="lg"
              as-child
              tooltip="Keiro · Internship Log"
              class="hover:bg-sidebar-accent/70 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0"
            >
              <RouterLink to="/" class="flex items-center gap-2.5">
                <div
                  class="flex size-8 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-primary text-primary-foreground font-heading text-sm font-bold shadow-xs"
                >
                  K
                </div>
                <div class="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <span class="truncate font-heading text-sm font-semibold tracking-tight">Keiro</span>
                  <span class="truncate text-xs text-muted-foreground">Internship Log</span>
                </div>
              </RouterLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <!-- Quick Search (Nuxt UI ContentSearchButton) -->
        <SidebarGroup class="pb-1">
          <SidebarGroupContent>
            <!-- Expanded Nuxt UI ContentSearchButton -->
            <div class="group-data-[collapsible=icon]:hidden">
              <ContentSearchButton label="Search..." @click="paletteOpen = true" />
            </div>

            <!-- Collapsed Centered Search Icon -->
            <SidebarMenu class="hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:items-center">
              <SidebarMenuItem class="flex justify-center">
                <SidebarMenuButton
                  tooltip="Search (Ctrl+K)"
                  class="cursor-pointer justify-center gap-0"
                  @click="paletteOpen = true"
                >
                  <Search class="size-4 shrink-0" />
                  <span class="sr-only">Search</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <!-- Daily Workflow Group -->
        <SidebarGroup>
          <SidebarGroupLabel class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Daily
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu class="group-data-[collapsible=icon]:items-center">
              <SidebarMenuItem
                v-for="item in dailyNavItems"
                :key="item.to"
                class="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center"
              >
                <SidebarMenuButton
                  as-child
                  :is-active="route.path === item.to"
                  :tooltip="item.label"
                  class="relative group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0"
                >
                  <RouterLink :to="item.to">
                    <component :is="item.icon" class="size-4 shrink-0" />
                    <span class="truncate group-data-[collapsible=icon]:hidden">{{ item.label }}</span>
                    <span
                      v-if="item.to === '/dtr' && timerStore.isClockedIn"
                      class="ml-auto size-2 shrink-0 rounded-full animate-pulse group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:top-1 group-data-[collapsible=icon]:right-1 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:size-1.5"
                      :class="timerStore.isOnBreak ? 'bg-status-pending' : 'bg-status-synced'"
                      :aria-label="timerStore.isOnBreak ? 'On break' : 'Shift active'"
                    />
                  </RouterLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <!-- Reports & Exports Group -->
        <SidebarGroup class="pt-0">
          <SidebarGroupLabel class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Reports
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu class="group-data-[collapsible=icon]:items-center">
              <SidebarMenuItem
                v-for="item in reportNavItems"
                :key="item.to"
                class="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center"
              >
                <SidebarMenuButton
                  as-child
                  :is-active="route.path === item.to"
                  :tooltip="item.label"
                  class="group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0"
                >
                  <RouterLink :to="item.to">
                    <component :is="item.icon" class="size-4 shrink-0" />
                    <span class="truncate group-data-[collapsible=icon]:hidden">{{ item.label }}</span>
                  </RouterLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <!-- Preferences Group -->
        <SidebarGroup class="pt-0">
          <SidebarGroupLabel class="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Preferences
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu class="group-data-[collapsible=icon]:items-center">
              <SidebarMenuItem
                v-for="item in systemNavItems"
                :key="item.to"
                class="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center"
              >
                <SidebarMenuButton
                  as-child
                  :is-active="route.path === item.to"
                  :tooltip="item.label"
                  class="group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0"
                >
                  <RouterLink :to="item.to">
                    <component :is="item.icon" class="size-4 shrink-0" />
                    <span class="truncate group-data-[collapsible=icon]:hidden">{{ item.label }}</span>
                  </RouterLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <!-- Footer: Theme Switcher + Sound Toggle + User Profile + Logout (all centered when collapsed) -->
      <SidebarFooter class="gap-3 pb-3 group-data-[collapsible=icon]:items-center">
        <!-- Expanded Theme Switcher & Sound Toggle (bryllim.com pairing) -->
        <div class="flex items-center gap-2 px-1 group-data-[collapsible=icon]:hidden">
          <ThemeSwitcher />
          <SoundToggle />
        </div>

        <!-- Collapsed Centered Theme Cycle & Sound Toggle Buttons -->
        <SidebarMenu class="hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:items-center">
          <SidebarMenuItem class="flex justify-center">
            <SidebarMenuButton
              :tooltip="themeTooltip"
              class="cursor-pointer justify-center gap-0"
              @click="cycleTheme"
            >
              <Monitor v-if="themeStore.preference === 'system'" class="size-4 shrink-0" />
              <Sun v-else-if="themeStore.preference === 'light'" class="size-4 shrink-0" />
              <Moon v-else class="size-4 shrink-0" />
              <span class="sr-only">{{ themeTooltip }}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem class="flex justify-center">
            <SidebarMenuButton
              data-sound-toggle="true"
              :tooltip="soundTooltip"
              class="cursor-pointer justify-center gap-0"
              @click="soundStore.toggle()"
            >
              <Volume2 v-if="soundStore.enabled" class="size-4 shrink-0" />
              <VolumeX v-else class="size-4 shrink-0 text-muted-foreground" />
              <span class="sr-only">{{ soundTooltip }}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <!-- Expanded Profile & Logout -->
        <div class="flex items-center justify-between gap-2 px-1 group-data-[collapsible=icon]:hidden">
          <div class="flex min-w-0 items-center gap-2.5">
            <div
              class="flex size-8 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-sidebar-accent font-heading text-xs font-semibold text-sidebar-foreground"
            >
              {{ userInitial }}
            </div>
            <div class="min-w-0">
              <p class="truncate text-xs font-medium text-sidebar-foreground">
                {{ authStore.user?.name ?? 'Intern' }}
              </p>
              <p class="truncate text-[11px] text-muted-foreground">
                {{ authStore.user?.email }}
              </p>
            </div>
          </div>
          <Tooltip>
            <TooltipTrigger as-child>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Log out"
                class="shrink-0 text-muted-foreground hover:text-foreground cursor-pointer"
                @click="handleLogout"
              >
                <LogOut class="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" class="text-xs">Log out</TooltipContent>
          </Tooltip>
        </div>

        <!-- Collapsed Centered Logout Icon -->
        <SidebarMenu class="hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:items-center">
          <SidebarMenuItem class="flex justify-center">
            <SidebarMenuButton
              tooltip="Log out"
              aria-label="Log out"
              class="cursor-pointer justify-center gap-0 text-muted-foreground hover:text-foreground"
              @click="handleLogout"
            >
              <LogOut class="size-4 shrink-0" />
              <span class="sr-only">Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>

    <!-- Elevated Inset Canvas (dashboard-01) -->
    <SidebarInset class="min-w-0">
      <!-- Top Inset Header with SidebarTrigger + Vertical Separator + Breadcrumb -->
      <header
        class="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-4 transition-[width,height] ease-linear md:rounded-t-xl sm:px-6"
      >
        <div class="flex min-w-0 items-center gap-2">
          <SidebarTrigger class="-ml-1 cursor-pointer" />
          <Separator orientation="vertical" class="mr-1 h-4 data-[orientation=vertical]:h-4" />

          <div class="flex items-center gap-2 md:hidden">
            <div
              class="flex size-6 items-center justify-center rounded-md border border-border bg-card font-heading text-xs font-bold"
            >
              K
            </div>
            <span class="font-heading text-sm font-semibold truncate">{{ activePageLabel }}</span>
          </div>

          <span class="hidden md:inline-block font-heading text-sm font-medium text-foreground truncate">
            {{ activePageLabel }}
          </span>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <ContentSearchButton
            collapsed
            label="Search..."
            class="md:hidden h-8 w-8"
            @click="paletteOpen = true"
          />
          <RouterLink
            v-if="timerStore.isClockedIn"
            to="/dtr"
            class="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 font-mono text-xs font-medium text-foreground tabular-nums transition-colors duration-150"
            :class="timerStore.isOnBreak ? 'border-status-pending/45' : 'border-foreground/30'"
            :title="timerStore.isOnBreak ? 'Currently on break — open Daily Time Record' : 'Shift in progress — open Daily Time Record'"
          >
            <span
              class="size-1.5 rounded-full animate-pulse"
              :class="timerStore.isOnBreak ? 'bg-status-pending' : 'bg-status-synced'"
            />
            <template v-if="timerStore.isOnBreak">
              On Break · {{ timerStore.formattedTotalBreak }}
            </template>
            <template v-else>
              {{ timerStore.formattedElapsed }}
            </template>
          </RouterLink>
          <SyncStatusBadge />
          <div class="flex items-center gap-1.5 md:hidden">
            <SoundToggle compact />
          </div>
        </div>
      </header>

      <!-- Body Area: DotGridBackdrop strictly scoped to the body canvas only -->
      <div class="relative flex flex-1 flex-col overflow-x-clip md:rounded-b-xl">
        <DotGridBackdrop scoped />
        <div class="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 md:pb-8 sm:px-6">
          <RouterView v-slot="{ Component, route: currentRoute }">
            <Transition name="keiro-page" mode="out-in">
              <component :is="Component" :key="currentRoute.path" />
            </Transition>
          </RouterView>
        </div>
      </div>
    </SidebarInset>

    <!-- Mobile Bottom Navigation Bar (5 primary thumb tabs; Report & Settings in drawer) -->
    <nav
      aria-label="Mobile navigation"
      class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xs md:hidden"
    >
      <RouterLink
        v-for="item in mobileTabItems"
        :key="item.to"
        :to="item.to"
        class="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg text-[11px] transition-colors"
        :class="route.path === item.to ? 'text-foreground font-semibold' : 'text-muted-foreground'"
      >
        <component :is="item.icon" class="size-4" />
        <span>{{ item.shortLabel }}</span>
      </RouterLink>
    </nav>

    <CommandPalette :open="paletteOpen" @close="paletteOpen = false" />
  </SidebarProvider>
</template>
