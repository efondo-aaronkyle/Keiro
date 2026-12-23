<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import DatePicker from '@/components/shared/DatePicker.vue'
import PageHeader from '@/components/shared/PageHeader.vue'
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
import { profileRepo } from '@/db/repositories'
import { profileApi } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'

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
const saving = ref<boolean>(false)

const commonTimezones = [
  'Asia/Manila',
  'Asia/Singapore',
  'Asia/Tokyo',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
]

async function loadProfile(): Promise<void> {
  loading.value = true
  const local = await profileRepo.getCurrent()
  const source = local ?? authStore.user?.internship_profile ?? null

  if (!source) {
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
  loading.value = false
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
    })
    await authStore.hydrateSession()
    void syncStore.syncNow()
  }

  saving.value = false
  toast.success('Internship settings saved.')
}

onMounted(() => {
  void loadProfile()
})
</script>

<template>
  <BlurFade class="max-w-2xl space-y-6">
    <PageHeader
      title="Internship Settings"
      subtitle="Set your required internship hours, company and supervisor details (printed on your timesheet PDF), and timezone."
    />

    <div
      v-if="loading"
      class="rounded-xl border border-border bg-card p-6 space-y-4"
      aria-label="Loading settings"
    >
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div v-for="idx in 6" :key="idx" class="space-y-1.5">
          <Skeleton class="h-3.5 w-28" />
          <Skeleton class="h-9 w-full rounded-md" />
        </div>
      </div>
      <div class="space-y-1.5">
        <Skeleton class="h-3.5 w-32" />
        <Skeleton class="h-9 w-full rounded-md" />
      </div>
      <div class="flex justify-end pt-2">
        <Skeleton class="h-8 w-28 rounded-md" />
      </div>
    </div>

    <form v-else class="rounded-xl border border-border bg-card p-6 space-y-4" @submit.prevent="handleSave">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div class="space-y-1.5">
          <Label for="s-company" class="text-xs text-muted-foreground">Company Name</Label>
          <Input id="s-company" v-model="companyName" type="text" placeholder="Acme Engineering" class="bg-background" />
        </div>

        <div class="space-y-1.5">
          <Label for="s-supervisor" class="text-xs text-muted-foreground">Supervisor Name</Label>
          <Input id="s-supervisor" v-model="supervisorName" type="text" placeholder="Senior Engineering Lead" class="bg-background" />
        </div>

        <div class="space-y-1.5">
          <Label for="s-role" class="text-xs text-muted-foreground">Role Title</Label>
          <Input id="s-role" v-model="roleTitle" type="text" class="bg-background" />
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

        <div class="space-y-1.5">
          <Label for="s-hours" class="text-xs text-muted-foreground">Required Internship Hours</Label>
          <NumberField id="s-hours" v-model="requiredHours" :min="1" :max="10000" :step="10">
            <NumberFieldContent>
              <NumberFieldDecrement class="cursor-pointer" />
              <NumberFieldInput class="bg-background font-mono text-xs tabular-nums" />
              <NumberFieldIncrement class="cursor-pointer" />
            </NumberFieldContent>
          </NumberField>
        </div>

        <div class="space-y-1.5">
          <Label for="s-break" class="text-xs text-muted-foreground">Default Break (Minutes)</Label>
          <NumberField id="s-break" v-model="defaultBreakMinutes" :min="0" :max="480" :step="15">
            <NumberFieldContent>
              <NumberFieldDecrement class="cursor-pointer" />
              <NumberFieldInput class="bg-background font-mono text-xs tabular-nums" />
              <NumberFieldIncrement class="cursor-pointer" />
            </NumberFieldContent>
          </NumberField>
        </div>
      </div>

      <div class="space-y-1.5">
        <Label for="s-tz" class="text-xs text-muted-foreground">Workday Timezone</Label>
        <Select v-model="timezone">
          <SelectTrigger id="s-tz" aria-label="Workday Timezone" class="w-full bg-background font-mono text-sm cursor-pointer">
            <SelectValue placeholder="Select timezone" />
          </SelectTrigger>
          <SelectContent class="border-border bg-card text-foreground">
            <SelectItem v-for="tz in commonTimezones" :key="tz" :value="tz" class="font-mono text-xs">
              {{ tz }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div class="flex justify-end pt-2">
        <Button type="submit" size="sm" :disabled="saving" class="cursor-pointer">
          {{ saving ? 'Saving...' : 'Save Settings' }}
        </Button>
      </div>
    </form>
  </BlurFade>
</template>
