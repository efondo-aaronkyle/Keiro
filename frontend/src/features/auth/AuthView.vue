<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BlurFade from '@/components/motion/BlurFade.vue'
import BlurText from '@/components/motion/BlurText.vue'
import DotGridBackdrop from '@/components/motion/DotGridBackdrop.vue'
import SoundToggle from '@/components/shared/SoundToggle.vue'
import ThemeSwitcher from '@/components/shared/ThemeSwitcher.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  <div class="relative min-h-screen bg-background text-foreground flex flex-col">
    <DotGridBackdrop />

    <header class="relative z-10 mx-auto flex w-full max-w-md items-center justify-between px-4 pt-6">
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-ink bg-primary text-primary-foreground font-heading text-base font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)]"
        >
          K
        </div>
        <span class="font-heading text-base font-extrabold tracking-tight">KEIRO</span>
      </div>
      <div class="flex items-center gap-2">
        <ThemeSwitcher />
        <SoundToggle />
      </div>
    </header>

    <main class="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <BlurFade :y-offset="10" class="rounded-2xl border-[1.5px] border-ink bg-card p-6 shadow-[4px_4px_0_0_var(--shadow-ink)] space-y-6">
        <div class="space-y-1.5">
          <h1 class="font-heading text-2xl font-extrabold tracking-tight">
            <BlurText
              :key="mode"
              :text="mode === 'login' ? 'Sign in to Keiro' : 'Create your account'"
            />
          </h1>
          <p class="text-sm text-muted-foreground">
            Track your internship hours, daily standups, and notes — online or offline.
          </p>
        </div>

        <div class="grid grid-cols-2 gap-1 rounded-xl border-[1.5px] border-ink bg-muted p-1 text-xs">
          <button
            type="button"
            class="rounded-lg py-1.5 font-semibold transition-all cursor-pointer"
            :class="
              mode === 'login'
                ? 'border border-ink bg-primary text-primary-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="mode = 'login'"
          >
            Sign In
          </button>
          <button
            type="button"
            class="rounded-lg py-1.5 font-semibold transition-all cursor-pointer"
            :class="
              mode === 'register'
                ? 'border border-ink bg-primary text-primary-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)]'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="mode = 'register'"
          >
            Register
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="handleSubmit">
          <div v-if="mode === 'register'" class="space-y-1.5">
            <Label for="name" class="text-xs text-muted-foreground">Full Name</Label>
            <Input
              id="name"
              v-model="name"
              type="text"
              required
              minlength="2"
              placeholder="Aaron Intern"
              class="bg-background"
            />
          </div>

          <div class="space-y-1.5">
            <Label for="email" class="text-xs text-muted-foreground">Email</Label>
            <Input
              id="email"
              v-model="email"
              type="email"
              required
              autocomplete="email"
              placeholder="intern@keiro.local"
              class="bg-background"
            />
          </div>

          <div class="space-y-1.5">
            <Label for="password" class="text-xs text-muted-foreground">Password</Label>
            <Input
              id="password"
              v-model="password"
              type="password"
              required
              minlength="8"
              autocomplete="current-password"
              placeholder="••••••••"
              class="bg-background"
            />
          </div>

          <div v-if="mode === 'register'" class="space-y-1.5">
            <Label for="password_confirmation" class="text-xs text-muted-foreground">
              Confirm Password
            </Label>
            <Input
              id="password_confirmation"
              v-model="passwordConfirmation"
              type="password"
              required
              minlength="8"
              placeholder="••••••••"
              class="bg-background"
            />
          </div>

          <p
            v-if="authStore.error"
            role="alert"
            class="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {{ authStore.error.message }}
          </p>

          <Button
            type="submit"
            :disabled="authStore.loading"
            class="w-full cursor-pointer active:scale-[0.99]"
          >
            {{ authStore.loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account' }}
          </Button>
        </form>

        <p v-if="mode === 'login'" class="text-center font-mono text-xs text-muted-foreground">
          Demo seed: intern@keiro.local / Password123!
        </p>
      </BlurFade>
    </main>
  </div>
</template>
