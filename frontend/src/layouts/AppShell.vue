<script setup lang="ts">
import {
  Award,
  CheckSquare,
  Clock,
  Code2,
  FilePlus2,
  FileText,
  LayoutGrid,
  ListTodo,
  LogOut,
  MessageSquarePlus,
  Monitor,
  Moon,
  Plus,
  PlusSquare,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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

const activeNavItem = computed(
  () => allNavItems.find((item) => item.to === route.path) ?? dailyNavItems[0]!,
)

const activePageLabel = computed<string>(() => activeNavItem.value.label)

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
  const next = order[(currentIdx + 1) % order.length] ?? 'light'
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
    <!-- Warm Studio Paper Sidebar with Crisp Ink Border -->
    <Sidebar variant="sidebar" collapsible="icon" class="border-r-[1.5px] border-ink">
      <!-- Brand Header -->
      <SidebarHeader class="pt-4 pb-2 group-data-[collapsible=icon]:items-center">
        <SidebarMenu class="group-data-[collapsible=icon]:items-center">
          <SidebarMenuItem class="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <SidebarMenuButton
              size="lg"
              as-child
              tooltip="Keiro · Internship Log"
              class="hover:bg-transparent group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0"
            >
              <RouterLink to="/" class="flex items-center gap-2.5">
                <div
                  class="flex size-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink bg-primary text-primary-foreground font-heading text-base font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)]"
                >
                  K
                </div>
                <div class="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <span class="truncate font-heading text-base font-extrabold tracking-tight text-foreground">
                    KEIRO
                  </span>
                  <span class="truncate font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                    — Internship Log —
                  </span>
                </div>
              </RouterLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent class="px-1">
        <!-- Daily Workflow Group -->
        <SidebarGroup>
          <SidebarGroupLabel class="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Daily
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu class="gap-1 group-data-[collapsible=icon]:items-center">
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
          <SidebarGroupLabel class="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Reports
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu class="gap-1 group-data-[collapsible=icon]:items-center">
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
          <SidebarGroupLabel class="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Preferences
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu class="gap-1 group-data-[collapsible=icon]:items-center">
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

      <!-- Footer: Theme Switcher + Sound Toggle + User Profile + Logout -->
      <SidebarFooter class="gap-3 pb-3.5 group-data-[collapsible=icon]:items-center">
        <div class="flex items-center gap-2 px-1 group-data-[collapsible=icon]:hidden">
          <ThemeSwitcher />
          <SoundToggle />
        </div>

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

        <div class="flex items-center justify-between gap-2 px-1 group-data-[collapsible=icon]:hidden">
          <div class="flex min-w-0 items-center gap-2.5">
            <div
              class="flex size-8 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink bg-pastel-lavender font-heading text-xs font-bold text-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]"
            >
              {{ userInitial }}
            </div>
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-sidebar-foreground">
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
                class="shrink-0 text-foreground cursor-pointer"
                @click="handleLogout"
              >
                <LogOut class="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" class="text-xs">Log out</TooltipContent>
          </Tooltip>
        </div>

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

    <!-- Warm Paper Command Center Canvas -->
    <SidebarInset class="min-w-0 bg-background">
      <!-- Top Command Center Header (Page Chip · Centered Search · Quick +New & Sync) -->
      <header
        class="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b-[1.5px] border-ink bg-sidebar/95 px-4 backdrop-blur-xs sm:px-6"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <SidebarTrigger class="-ml-1 cursor-pointer" />

          <div class="flex min-w-0 items-center gap-2">
            <span
              class="flex size-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-ink bg-pastel-lavender text-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]"
            >
              <component :is="activeNavItem.icon" class="size-3.5" />
            </span>
            <span class="font-heading text-sm font-bold text-foreground truncate">
              {{ activePageLabel }}
            </span>
          </div>
        </div>

        <!-- Centered Command Search Bar (Desktop & Tablet) -->
        <div class="hidden md:flex flex-1 max-w-md mx-2">
          <ContentSearchButton
            label="Search pages, notes, tasks or actions..."
            @click="paletteOpen = true"
          />
        </div>

        <!-- Right Quick Controls -->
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
            class="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-ink px-2.5 py-1.5 font-mono text-xs font-semibold text-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)] tabular-nums transition-colors duration-150"
            :class="timerStore.isOnBreak ? 'bg-pastel-peach' : 'bg-pastel-mint'"
            :title="timerStore.isOnBreak ? 'Currently on break — open Daily Time Record' : 'Shift in progress — open Daily Time Record'"
          >
            <span
              class="size-2 rounded-full animate-pulse"
              :class="timerStore.isOnBreak ? 'bg-status-pending' : 'bg-status-synced'"
            />
            <template v-if="timerStore.isOnBreak">
              On Break · {{ timerStore.formattedTotalBreak }}
            </template>
            <template v-else>
              {{ timerStore.formattedElapsed }}
            </template>
          </RouterLink>

          <!-- Mint "+ New" Quick Capture Dropdown (Matches Reference Command Bar) -->
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                class="hidden sm:inline-flex cursor-pointer"
              >
                <Plus class="h-3.5 w-3.5" />
                New
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              :side-offset="6"
              class="w-48 rounded-xl border-[1.5px] border-ink bg-card p-1.5 text-foreground shadow-[3px_3px_0_0_var(--shadow-ink)]"
            >
              <DropdownMenuItem
                class="flex items-center gap-2 rounded-lg text-xs font-medium cursor-pointer"
                @click="router.push({ path: '/tasks', query: { action: 'new' } })"
              >
                <PlusSquare class="h-3.5 w-3.5 text-muted-foreground" />
                New Task
              </DropdownMenuItem>
              <DropdownMenuItem
                class="flex items-center gap-2 rounded-lg text-xs font-medium cursor-pointer"
                @click="router.push({ path: '/standups', query: { action: 'new' } })"
              >
                <MessageSquarePlus class="h-3.5 w-3.5 text-muted-foreground" />
                New Standup
              </DropdownMenuItem>
              <DropdownMenuItem
                class="flex items-center gap-2 rounded-lg text-xs font-medium cursor-pointer"
                @click="router.push({ path: '/notes', query: { action: 'new' } })"
              >
                <FilePlus2 class="h-3.5 w-3.5 text-muted-foreground" />
                New Note
              </DropdownMenuItem>
              <DropdownMenuItem
                class="flex items-center gap-2 rounded-lg text-xs font-medium cursor-pointer"
                @click="router.push('/dtr')"
              >
                <Clock class="h-3.5 w-3.5 text-muted-foreground" />
                Log Shift
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <SyncStatusBadge />

          <div class="flex items-center gap-1.5 md:hidden">
            <SoundToggle compact />
          </div>
        </div>
      </header>

      <!-- Body Canvas -->
      <div class="relative flex flex-1 flex-col overflow-x-clip">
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

    <!-- Mobile Bottom Navigation Bar -->
    <nav
      aria-label="Mobile navigation"
      class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t-[1.5px] border-ink bg-sidebar/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xs md:hidden"
    >
      <RouterLink
        v-for="item in mobileTabItems"
        :key="item.to"
        :to="item.to"
        class="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] transition-colors"
        :class="
          route.path === item.to
            ? 'border-[1.5px] border-ink bg-primary font-bold text-primary-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]'
            : 'text-muted-foreground'
        "
      >
        <component :is="item.icon" class="size-4" />
        <span>{{ item.shortLabel }}</span>
      </RouterLink>
    </nav>

    <CommandPalette :open="paletteOpen" @close="paletteOpen = false" />
  </SidebarProvider>
</template>
