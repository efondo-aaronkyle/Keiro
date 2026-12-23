<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import { profileRepo } from '@/db/repositories'
import { profileApi } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'

const authStore = useAuthStore()
const syncStore = useSyncStore()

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
  const local = await profileRepo.getCurrent()
  const source = local ?? authStore.user?.internship_profile ?? null

  if (!source) return

  profileId.value = source.id
  companyName.value = source.company_name
  supervisorName.value = source.supervisor_name
  roleTitle.value = source.role_title
  requiredHours.value = Math.round((source.required_minutes / 60) * 10) / 10
  defaultBreakMinutes.value = source.default_break_minutes
  timezone.value = source.timezone || 'Asia/Manila'
  startDate.value = source.start_date ?? ''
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
  <div class="max-w-2xl space-y-6">
    <div class="space-y-1">
      <h1 class="font-heading text-2xl font-semibold tracking-tight">Internship Settings</h1>
      <p class="text-sm text-muted-foreground">
        Configure your OJT target hours, company/supervisor details (used on your DTR PDF), and timezone.
      </p>
    </div>

    <form class="rounded-xl border border-border bg-card p-6 space-y-4" @submit.prevent="handleSave">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div class="space-y-1.5">
          <label for="s-company" class="block text-xs font-medium text-muted-foreground">Company Name</label>
          <input
            id="s-company"
            v-model="companyName"
            type="text"
            placeholder="Acme Engineering"
            class="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>

        <div class="space-y-1.5">
          <label for="s-supervisor" class="block text-xs font-medium text-muted-foreground">Supervisor Name</label>
          <input
            id="s-supervisor"
            v-model="supervisorName"
            type="text"
            placeholder="Senior Engineering Lead"
            class="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>

        <div class="space-y-1.5">
          <label for="s-role" class="block text-xs font-medium text-muted-foreground">Role Title</label>
          <input
            id="s-role"
            v-model="roleTitle"
            type="text"
            class="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>

        <div class="space-y-1.5">
          <label for="s-start" class="block text-xs font-medium text-muted-foreground">Start Date</label>
          <input
            id="s-start"
            v-model="startDate"
            type="date"
            class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground"
          />
        </div>

        <div class="space-y-1.5">
          <label for="s-hours" class="block text-xs font-medium text-muted-foreground">
            Required OJT Hours
          </label>
          <input
            id="s-hours"
            v-model.number="requiredHours"
            type="number"
            min="1"
            max="10000"
            step="1"
            class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground tabular-nums"
          />
        </div>

        <div class="space-y-1.5">
          <label for="s-break" class="block text-xs font-medium text-muted-foreground">
            Default Break (Minutes)
          </label>
          <input
            id="s-break"
            v-model.number="defaultBreakMinutes"
            type="number"
            min="0"
            max="480"
            class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground tabular-nums"
          />
        </div>
      </div>

      <div class="space-y-1.5">
        <label for="s-tz" class="block text-xs font-medium text-muted-foreground">Workday Timezone</label>
        <select
          id="s-tz"
          v-model="timezone"
          class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground"
        >
          <option v-for="tz in commonTimezones" :key="tz" :value="tz">{{ tz }}</option>
        </select>
      </div>

      <div class="flex justify-end pt-2">
        <button
          type="submit"
          :disabled="saving"
          class="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
        >
          {{ saving ? 'Saving...' : 'Save Settings' }}
        </button>
      </div>
    </form>
  </div>
</template>
