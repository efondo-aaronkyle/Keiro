<script setup lang="ts">
import { Building2, Check, Clock, FileText, RotateCcw } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import SpotlightCard from '@/components/motion/SpotlightCard.vue'
import BackupRestoreCard from '@/components/shared/BackupRestoreCard.vue'
import DatePicker from '@/components/shared/DatePicker.vue'
import HolidaysCard from '@/components/shared/HolidaysCard.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/components/ui/number-field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import type { ExcludedDayEntry } from '@/db/keiro-db'
import { profileRepo } from '@/db/repositories'
import { profileApi } from '@/lib/api-client'
import { normalizeExcludedDays } from '@/lib/schedule'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getWorkDateInTimezone } from '@/stores/timer'

const authStore = useAuthStore()
const syncStore = useSyncStore()

const loading = ref<boolean>(true)
const profileId = ref<string>(crypto.randomUUID())
const companyName = ref<string>('')
const supervisorName = ref<string>('')
const roleTitle = ref<string>('Software Developer Intern')
const requiredHours = ref<number>(500)
const defaultBreakMinutes = ref<number>(60)
const timezone = ref<string>('Asia/Manila')
const startDate = ref<string>('')
const excludedDates = ref<ExcludedDayEntry[]>([])
const saving = ref<boolean>(false)

const todayDate = computed<string>(() => getWorkDateInTimezone(new Date(), timezone.value))

interface SettingsSnapshot {
  companyName: string
  supervisorName: string
  roleTitle: string
  requiredHours: number
  defaultBreakMinutes: number
  timezone: string
  startDate: string
}

const savedSnapshot = ref<SettingsSnapshot>({
  companyName: '',
  supervisorName: '',
  roleTitle: 'Software Developer Intern',
  requiredHours: 500,
  defaultBreakMinutes: 60,
  timezone: 'Asia/Manila',
  startDate: '',
})

const hourPresets = [300, 486, 500, 600]

const timezoneOptions: Array<{ value: string; label: string }> = [
  { value: 'Asia/Manila', label: 'Manila (GMT+8)' },
  { value: 'Asia/Singapore', label: 'Singapore (GMT+8)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (GMT+9)' },
  { value: 'UTC', label: 'UTC (GMT+0)' },
  { value: 'America/New_York', label: 'New York (EST / EDT)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PST / PDT)' },
  { value: 'Europe/London', label: 'London (GMT / BST)' },
]

const hasUnsavedChanges = computed<boolean>(() => {
  const s = savedSnapshot.value
  return (
    companyName.value !== s.companyName ||
    supervisorName.value !== s.supervisorName ||
    roleTitle.value !== s.roleTitle ||
    requiredHours.value !== s.requiredHours ||
    defaultBreakMinutes.value !== s.defaultBreakMinutes ||
    timezone.value !== s.timezone ||
    startDate.value !== s.startDate
  )
})

const estimatedWorkdays = computed<number>(() =>
  Math.max(1, Math.ceil((Math.max(1, requiredHours.value) * 60) / 480)),
)

const timezoneLabel = computed<string>(
  () => timezoneOptions.find((t) => t.value === timezone.value)?.label ?? timezone.value,
)

const formattedStartDate = computed<string>(() => {
  if (!startDate.value) return 'Not set'
  const d = new Date(`${startDate.value}T12:00:00`)
  if (Number.isNaN(d.getTime())) return startDate.value
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
})

function captureSnapshot(): void {
  savedSnapshot.value = {
    companyName: companyName.value,
    supervisorName: supervisorName.value,
    roleTitle: roleTitle.value,
    requiredHours: requiredHours.value,
    defaultBreakMinutes: defaultBreakMinutes.value,
    timezone: timezone.value,
    startDate: startDate.value,
  }
}

function resetChanges(): void {
  const s = savedSnapshot.value
  companyName.value = s.companyName
  supervisorName.value = s.supervisorName
  roleTitle.value = s.roleTitle
  requiredHours.value = s.requiredHours
  defaultBreakMinutes.value = s.defaultBreakMinutes
  timezone.value = s.timezone
  startDate.value = s.startDate
}

async function loadProfile(showSkeleton = false): Promise<void> {
  if (showSkeleton) {
    loading.value = true
  }
  const local = await profileRepo.getCurrent()
  const source = local ?? authStore.user?.internship_profile ?? null

  if (!source) {
    captureSnapshot()
    loading.value = false
    return
  }

  profileId.value = source.id
  companyName.value = source.company_name
  supervisorName.value = source.supervisor_name
  roleTitle.value = source.role_title
  requiredHours.value = Math.round((source.required_minutes / 60) * 10) / 10
  defaultBreakMinutes.value = source.default_break_minutes
  timezone.value = source.timezone || 'Asia/Manila'
  startDate.value = source.start_date ?? ''
  excludedDates.value = normalizeExcludedDays(source.excluded_dates ?? [])
  captureSnapshot()
  loading.value = false
}

async function handleExcludedDatesSave(nextList: ExcludedDayEntry[]): Promise<void> {
  const saved = await profileRepo.saveExcludedDates(nextList, {
    id: profileId.value,
    company_name: companyName.value.trim(),
    supervisor_name: supervisorName.value.trim(),
    role_title: roleTitle.value.trim() || 'Software Developer Intern',
    required_minutes: Math.max(60, Math.round(requiredHours.value * 60)),
    default_break_minutes: Math.max(0, Number(defaultBreakMinutes.value) || 0),
    timezone: timezone.value,
    start_date: startDate.value || null,
  })
  excludedDates.value = saved.excluded_dates ?? []
  if (syncStore.isOnline) {
    await profileApi.update({ excluded_dates: excludedDates.value })
    await authStore.hydrateSession()
    void syncStore.syncNow()
  }
}

async function handleSave(): Promise<void> {
  saving.value = true
  const requiredMinutes = Math.max(60, Math.round(requiredHours.value * 60))

  const saved = await profileRepo.save({
    id: profileId.value,
    company_name: companyName.value.trim(),
    supervisor_name: supervisorName.value.trim(),
    role_title: roleTitle.value.trim() || 'Software Developer Intern',
    required_minutes: requiredMinutes,
    default_break_minutes: Math.max(0, Number(defaultBreakMinutes.value) || 0),
    timezone: timezone.value,
    start_date: startDate.value || null,
    excluded_dates: excludedDates.value,
    client_updated_at: new Date().toISOString(),
  })

  if (syncStore.isOnline) {
    await profileApi.update({
      company_name: saved.company_name,
      supervisor_name: saved.supervisor_name,
      role_title: saved.role_title,
      required_minutes: saved.required_minutes,
      default_break_minutes: saved.default_break_minutes,
      timezone: saved.timezone,
      start_date: saved.start_date,
      excluded_dates: saved.excluded_dates ?? [],
    })
    await authStore.hydrateSession()
    void syncStore.syncNow()
  }

  companyName.value = saved.company_name
  supervisorName.value = saved.supervisor_name
  roleTitle.value = saved.role_title
  captureSnapshot()
  saving.value = false
  toast.success('Internship settings saved.')
}

onMounted(() => {
  void loadProfile(true)
})
</script>

<template>
  <BlurFade class="space-y-6">
    <PageHeader
      title="Internship Settings"
      subtitle="Manage your company details, required hours, and schedule preferences."
    >
      <template #actions>
        <Badge
          v-if="!loading && hasUnsavedChanges"
          variant="outline"
          class="gap-1.5 rounded-md border-border bg-card px-2.5 py-1 font-mono text-xs text-foreground"
        >
          <span class="size-1.5 rounded-full bg-status-pending" />
          Unsaved changes
        </Badge>
        <Badge
          v-else-if="!loading"
          variant="outline"
          class="gap-1.5 rounded-md border-border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground"
        >
          <Check class="size-3 text-status-synced" />
          All saved
        </Badge>
      </template>
    </PageHeader>

    <!-- Exact-Position 2-Column Skeleton -->
    <div v-if="loading" class="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-label="Loading settings">
      <div class="lg:col-span-7 space-y-5">
        <div class="rounded-xl border border-border bg-card p-5 space-y-4">
          <div class="space-y-1.5">
            <Skeleton class="h-4 w-36" />
            <Skeleton class="h-3.5 w-60" />
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div v-for="idx in 4" :key="idx" class="space-y-1.5">
              <Skeleton class="h-3.5 w-24" />
              <Skeleton class="h-9 w-full rounded-md" />
            </div>
          </div>
        </div>
        <div class="rounded-xl border border-border bg-card p-5 space-y-4">
          <div class="space-y-1.5">
            <Skeleton class="h-4 w-36" />
            <Skeleton class="h-3.5 w-64" />
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div v-for="idx in 2" :key="idx" class="space-y-1.5">
              <Skeleton class="h-3.5 w-32" />
              <Skeleton class="h-9 w-full rounded-md" />
            </div>
          </div>
          <Skeleton class="h-9 w-full rounded-md" />
        </div>
        <div class="rounded-xl border border-border bg-card p-5 space-y-4">
          <div class="space-y-1.5">
            <Skeleton class="h-4 w-36" />
            <Skeleton class="h-3.5 w-64" />
          </div>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div v-for="idx in 4" :key="idx" class="space-y-1">
              <Skeleton class="h-3 w-14" />
              <Skeleton class="h-5 w-10" />
            </div>
          </div>
          <div class="flex justify-end gap-2">
            <Skeleton class="h-8 w-36 rounded-md" />
            <Skeleton class="h-8 w-32 rounded-md" />
          </div>
        </div>
      </div>

      <div class="lg:col-span-5">
        <div class="rounded-xl border border-border bg-card p-5 space-y-4">
          <Skeleton class="h-4 w-40" />
          <Skeleton class="h-36 w-full rounded-lg" />
          <Skeleton class="h-9 w-full rounded-md" />
        </div>
        <div class="rounded-xl border border-border bg-card p-5 space-y-4">
          <div class="space-y-1.5">
            <Skeleton class="h-4 w-36" />
            <Skeleton class="h-3.5 w-64" />
          </div>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div v-for="idx in 4" :key="idx" class="space-y-1">
              <Skeleton class="h-3 w-14" />
              <Skeleton class="h-5 w-10" />
            </div>
          </div>
          <div class="flex justify-end gap-2">
            <Skeleton class="h-8 w-36 rounded-md" />
            <Skeleton class="h-8 w-32 rounded-md" />
          </div>
        </div>
      </div>
    </div>

    <!-- Live Hydrated 2-Column Settings Workspace -->
    <form v-else class="grid grid-cols-1 gap-5 lg:grid-cols-12" @submit.prevent="handleSave">
      <!-- Left Column: Grouped Settings Cards -->
      <div class="lg:col-span-7 space-y-5">
        <!-- Card 1: Company & Role -->
        <section class="rounded-xl border border-border bg-card p-5 space-y-4">
          <div class="flex items-start gap-2.5 border-b border-border pb-3.5">
            <div class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
              <Building2 class="size-4" />
            </div>
            <div class="space-y-0.5">
              <h2 class="font-heading text-sm font-semibold">Company &amp; Role</h2>
              <p class="text-xs text-muted-foreground">
                Shown at the top of your printable Daily Time Record PDF.
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label for="s-company" class="text-xs text-muted-foreground">Company Name</Label>
              <Input
                id="s-company"
                v-model="companyName"
                type="text"
                placeholder="e.g., Chara Global"
                class="bg-background"
              />
            </div>

            <div class="space-y-1.5">
              <Label for="s-supervisor" class="text-xs text-muted-foreground">Supervisor Name</Label>
              <Input
                id="s-supervisor"
                v-model="supervisorName"
                type="text"
                placeholder="e.g., Maria Santos or IT Head"
                class="bg-background"
              />
            </div>

            <div class="space-y-1.5">
              <Label for="s-role" class="text-xs text-muted-foreground">Your Role</Label>
              <Input
                id="s-role"
                v-model="roleTitle"
                type="text"
                placeholder="e.g., Web Developer Intern"
                class="bg-background"
              />
            </div>

            <div class="space-y-1.5">
              <Label for="s-start" class="text-xs text-muted-foreground">Start Date</Label>
              <DatePicker
                id="s-start"
                v-model="startDate"
                clearable
                placeholder="Select start date"
                aria-label="Internship start date"
              />
            </div>
          </div>
        </section>

        <!-- Card 2: Schedule & Hours -->
        <section class="rounded-xl border border-border bg-card p-5 space-y-4">
          <div class="flex items-start gap-2.5 border-b border-border pb-3.5">
            <div class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
              <Clock class="size-4" />
            </div>
            <div class="space-y-0.5">
              <h2 class="font-heading text-sm font-semibold">Schedule &amp; Hours</h2>
              <p class="text-xs text-muted-foreground">
                Used to calculate your progress bar, remaining days, and default shift break.
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="s-hours" class="text-xs text-muted-foreground">Required Internship Hours</Label>
              <NumberField id="s-hours" v-model="requiredHours" :min="1" :max="10000" :step="10">
                <NumberFieldContent>
                  <NumberFieldDecrement class="cursor-pointer" />
                  <NumberFieldInput class="bg-background font-mono text-xs tabular-nums" />
                  <NumberFieldIncrement class="cursor-pointer" />
                </NumberFieldContent>
              </NumberField>
              <div class="flex flex-wrap items-center gap-1">
                <button
                  v-for="preset in hourPresets"
                  :key="preset"
                  type="button"
                  class="rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors cursor-pointer"
                  :class="
                    requiredHours === preset
                      ? 'border-foreground/30 bg-accent text-foreground font-medium'
                      : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                  "
                  @click="requiredHours = preset"
                >
                  {{ preset }}h
                </button>
              </div>
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <Label for="s-break" class="text-xs text-muted-foreground">Default Break (Minutes)</Label>
                <button
                  v-if="defaultBreakMinutes > 0"
                  type="button"
                  class="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                  @click="defaultBreakMinutes = 0"
                >
                  No break
                </button>
              </div>
              <NumberField id="s-break" v-model="defaultBreakMinutes" :min="0" :max="480" :step="15">
                <NumberFieldContent>
                  <NumberFieldDecrement class="cursor-pointer" />
                  <NumberFieldInput class="bg-background font-mono text-xs tabular-nums" />
                  <NumberFieldIncrement class="cursor-pointer" />
                </NumberFieldContent>
              </NumberField>
              <p class="text-[11px] text-muted-foreground">
                Automatically pre-filled whenever you clock out.
              </p>
            </div>
          </div>

          <div class="space-y-1.5 pt-1">
            <Label for="s-tz" class="text-xs text-muted-foreground">Timezone</Label>
            <Select v-model="timezone">
              <SelectTrigger id="s-tz" aria-label="Workday Timezone" class="w-full bg-background text-sm cursor-pointer">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent class="border-border bg-card text-foreground">
                <SelectItem
                  v-for="tz in timezoneOptions"
                  :key="tz.value"
                  :value="tz.value"
                  class="text-xs"
                >
                  {{ tz.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </section>

        <!-- Card 3: Holidays & Excused Days -->
        <HolidaysCard
          :model-value="excludedDates"
          :today-date="todayDate"
          @save="handleExcludedDatesSave"
        />

        <!-- Card 4: Portable Offline Backup & Restore (.json) -->
        <BackupRestoreCard @restored="loadProfile(false)" />
      </div>

      <!-- Right Column: Live Timesheet PDF Header Preview & Save Actions -->
      <div class="lg:col-span-5 space-y-4">
        <SpotlightCard class="bg-gradient-to-t from-card via-card to-card/60 lg:sticky lg:top-20">
          <div class="p-5 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h2 class="flex items-center gap-2 font-heading text-sm font-semibold">
                <FileText class="size-4 text-muted-foreground" />
                Timesheet Preview
              </h2>
              <Badge variant="secondary" class="font-mono text-[10px]">
                Live
              </Badge>
            </div>

            <p class="text-xs text-muted-foreground">
              This header appears on your exported Daily Time Record PDF.
            </p>

            <!-- Miniature Printable Header Mockup -->
            <div class="rounded-lg border border-border bg-background p-4 space-y-3 text-xs">
              <div class="border-b border-border pb-2.5 space-y-0.5">
                <p class="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Daily Time Record
                </p>
                <p class="font-heading text-sm font-semibold text-foreground truncate">
                  {{ companyName.trim() || 'Your Company Name' }}
                </p>
              </div>

              <dl class="grid grid-cols-2 gap-x-3 gap-y-2.5">
                <div class="min-w-0">
                  <dt class="text-[11px] text-muted-foreground">Intern</dt>
                  <dd class="truncate font-medium text-foreground">
                    {{ authStore.user?.name || 'Intern' }}
                  </dd>
                </div>
                <div class="min-w-0">
                  <dt class="text-[11px] text-muted-foreground">Role</dt>
                  <dd class="truncate font-medium text-foreground">
                    {{ roleTitle.trim() || 'Developer Intern' }}
                  </dd>
                </div>
                <div class="min-w-0">
                  <dt class="text-[11px] text-muted-foreground">Supervisor</dt>
                  <dd class="truncate font-medium text-foreground">
                    {{ supervisorName.trim() || 'Not set' }}
                  </dd>
                </div>
                <div class="min-w-0">
                  <dt class="text-[11px] text-muted-foreground">Start Date</dt>
                  <dd class="font-mono font-medium text-foreground tabular-nums">
                    {{ formattedStartDate }}
                  </dd>
                </div>
              </dl>

              <div class="grid grid-cols-2 gap-3 border-t border-border pt-2.5 font-mono text-[11px] tabular-nums">
                <div>
                  <span class="text-muted-foreground">Goal:</span>
                  <span class="ml-1 font-semibold text-foreground">{{ requiredHours }}h</span>
                  <p class="text-[10px] text-muted-foreground">~{{ estimatedWorkdays }} workdays</p>
                </div>
                <div>
                  <span class="text-muted-foreground">Break:</span>
                  <span class="ml-1 font-semibold text-foreground">
                    {{ defaultBreakMinutes > 0 ? `${defaultBreakMinutes}m` : 'None' }}
                  </span>
                  <p class="truncate text-[10px] text-muted-foreground">{{ timezoneLabel }}</p>
                </div>
              </div>
            </div>

            <!-- Action Buttons -->
            <div class="flex items-center justify-end gap-2 pt-1">
              <Button
                v-if="hasUnsavedChanges"
                type="button"
                variant="outline"
                size="sm"
                class="cursor-pointer"
                @click="resetChanges"
              >
                <RotateCcw class="h-3.5 w-3.5" />
                Reset
              </Button>
              <Button
                type="submit"
                size="sm"
                :disabled="saving || !hasUnsavedChanges"
                class="cursor-pointer active:scale-[0.98]"
              >
                {{ saving ? 'Saving...' : 'Save Settings' }}
              </Button>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </form>
  </BlurFade>
</template>
