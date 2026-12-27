import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { keiroDb } from '@/db/keiro-db'
import {
  authApi,
  getStoredToken,
  setStoredToken,
  type ApiErrorPayload,
  type UserDto,
} from '@/lib/api-client'
import { clearActiveBreakState } from '@/lib/shift-break'

const USER_CACHE_KEY = 'keiro.auth.user'

function loadCachedUser(): UserDto | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY)
    return raw ? (JSON.parse(raw) as UserDto) : null
  } catch {
    return null
  }
}

async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist()
    }
  } catch {
    // Non-fatal on browsers without StorageManager.persist
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(getStoredToken())
  const user = ref<UserDto | null>(loadCachedUser())
  const loading = ref<boolean>(false)
  const error = ref<ApiErrorPayload | null>(null)

  const isAuthenticated = computed<boolean>(() => Boolean(token.value && user.value))

  function persistSession(nextToken: string, nextUser: UserDto): void {
    token.value = nextToken
    user.value = nextUser
    setStoredToken(nextToken)
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(nextUser))
    void requestPersistentStorage()
  }

  async function login(email: string, password: string): Promise<boolean> {
    loading.value = true
    error.value = null

    const result = await authApi.login({
      email,
      password,
      device_name: navigator.userAgent.slice(0, 60),
    })

    loading.value = false

    if (!result.ok) {
      error.value = result.error
      return false
    }

    persistSession(result.data.token, result.data.user)
    return true
  }

  async function register(payload: {
    name: string
    email: string
    password: string
    password_confirmation: string
  }): Promise<boolean> {
    loading.value = true
    error.value = null

    const result = await authApi.register({
      ...payload,
      device_name: navigator.userAgent.slice(0, 60),
    })

    loading.value = false

    if (!result.ok) {
      error.value = result.error
      return false
    }

    persistSession(result.data.token, result.data.user)
    return true
  }

  async function hydrateSession(): Promise<void> {
    if (!token.value || !navigator.onLine) {
      return
    }

    const result = await authApi.me()
    if (result.ok) {
      user.value = result.data.user
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(result.data.user))
    } else if (result.error.code === 'UNAUTHENTICATED') {
      await clearLocalSession()
    }
  }

  async function clearLocalSession(): Promise<void> {
    token.value = null
    user.value = null
    setStoredToken(null)
    localStorage.removeItem(USER_CACHE_KEY)
    clearActiveBreakState()
    await keiroDb.clearAllLocalData()
  }

  async function logout(): Promise<void> {
    if (token.value && navigator.onLine) {
      await authApi.logout()
    }
    await clearLocalSession()
  }

  return {
    token,
    user,
    loading,
    error,
    isAuthenticated,
    login,
    register,
    hydrateSession,
    logout,
  }
})
