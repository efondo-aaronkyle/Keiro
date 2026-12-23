<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import ThemeSwitcher from '@/components/shared/ThemeSwitcher.vue'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const mode = ref<'login' | 'register'>('login')
const name = ref<string>('')
const email = ref<string>('')
const password = ref<string>('')
const passwordConfirmation = ref<string>('')

async function handleSubmit(): Promise<void> {
  if (mode.value === 'login') {
    const ok = await authStore.login(email.value, password.value)
    if (ok) {
      toast.success('Welcome back to Keiro.')
      await router.push('/')
    }
    return
  }

  const ok = await authStore.register({
    name: name.value,
    email: email.value,
    password: password.value,
    password_confirmation: passwordConfirmation.value,
  })
  if (ok) {
    toast.success('Account created. Internship profile initialized.')
    await router.push('/')
  }
}
</script>

<template>
  <div class="min-h-screen bg-background text-foreground keiro-dot-grid flex flex-col">
    <header class="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-6">
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card font-heading text-sm font-bold"
        >
          K
        </div>
        <span class="font-heading text-sm font-semibold tracking-tight">Keiro</span>
      </div>
      <ThemeSwitcher />
    </header>

    <main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <div class="rounded-xl border border-border bg-card p-6 space-y-6">
        <div class="space-y-1.5">
          <h1 class="font-heading text-2xl font-semibold tracking-tight">
            {{ mode === 'login' ? 'Sign in to Keiro' : 'Create your fieldbook' }}
          </h1>
          <p class="text-sm text-muted-foreground">
            Offline-first OJT tracker, standups, and engineering journal.
          </p>
        </div>

        <div class="grid grid-cols-2 rounded-lg border border-border bg-background p-1 text-xs">
          <button
            type="button"
            class="rounded-md py-1.5 font-medium transition-colors cursor-pointer"
            :class="mode === 'login' ? 'bg-accent text-foreground' : 'text-muted-foreground'"
            @click="mode = 'login'"
          >
            Sign In
          </button>
          <button
            type="button"
            class="rounded-md py-1.5 font-medium transition-colors cursor-pointer"
            :class="mode === 'register' ? 'bg-accent text-foreground' : 'text-muted-foreground'"
            @click="mode = 'register'"
          >
            Register
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="handleSubmit">
          <div v-if="mode === 'register'" class="space-y-1.5">
            <label for="name" class="block text-xs font-medium text-muted-foreground">Full Name</label>
            <input
              id="name"
              v-model="name"
              type="text"
              required
              minlength="2"
              placeholder="Aaron Intern"
              class="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div class="space-y-1.5">
            <label for="email" class="block text-xs font-medium text-muted-foreground">Email</label>
            <input
              id="email"
              v-model="email"
              type="email"
              required
              autocomplete="email"
              placeholder="intern@keiro.local"
              class="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div class="space-y-1.5">
            <label for="password" class="block text-xs font-medium text-muted-foreground">Password</label>
            <input
              id="password"
              v-model="password"
              type="password"
              required
              minlength="8"
              autocomplete="current-password"
              placeholder="••••••••"
              class="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div v-if="mode === 'register'" class="space-y-1.5">
            <label for="password_confirmation" class="block text-xs font-medium text-muted-foreground">
              Confirm Password
            </label>
            <input
              id="password_confirmation"
              v-model="passwordConfirmation"
              type="password"
              required
              minlength="8"
              placeholder="••••••••"
              class="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <p
            v-if="authStore.error"
            role="alert"
            class="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {{ authStore.error.message }}
          </p>

          <button
            type="submit"
            :disabled="authStore.loading"
            class="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {{ authStore.loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account' }}
          </button>
        </form>

        <p v-if="mode === 'login'" class="text-center font-mono text-xs text-muted-foreground">
          Demo seed: intern@keiro.local / Password123!
        </p>
      </div>
    </main>
  </div>
</template>
