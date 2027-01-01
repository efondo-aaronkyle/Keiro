import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ThemePreference = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'keiro.theme'

function applyThemeToDocument(preference: ThemePreference): void {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const isDark = preference === 'dark' || (preference === 'system' && prefersDark)

  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.classList.toggle('light', !isDark)

  const themeMeta = document.querySelector('meta[name="theme-color"]')
  if (themeMeta) {
    themeMeta.setAttribute('content', isDark ? '#171513' : '#f6f1e4')
  }
}

export const useThemeStore = defineStore('theme', () => {
  const saved = localStorage.getItem(STORAGE_KEY)
  const initial: ThemePreference =
    saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light'

  const preference = ref<ThemePreference>(initial)

  function setTheme(next: ThemePreference): void {
    preference.value = next
    localStorage.setItem(STORAGE_KEY, next)
    applyThemeToDocument(next)
  }

  function initThemeListener(): void {
    applyThemeToDocument(preference.value)

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    mediaQuery.addEventListener('change', () => {
      if (preference.value === 'system') {
        applyThemeToDocument('system')
      }
    })
  }

  return {
    preference,
    setTheme,
    initThemeListener,
  }
})
