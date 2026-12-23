import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSoundStore } from '@/stores/sound'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length(): number {
      return map.size
    },
    clear(): void {
      map.clear()
    },
    getItem(key: string): string | null {
      return map.has(key) ? (map.get(key) ?? null) : null
    },
    key(index: number): string | null {
      return Array.from(map.keys())[index] ?? null
    },
    removeItem(key: string): void {
      map.delete(key)
    },
    setItem(key: string, value: string): void {
      map.set(key, value)
    },
  }
}

describe('useSoundStore', () => {
  let memoryStorage: Storage

  beforeEach(() => {
    memoryStorage = createMemoryStorage()
    vi.stubGlobal('localStorage', memoryStorage)
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('defaults to enabled and persists mute/unmute state', () => {
    const store = useSoundStore()
    expect(store.enabled).toBe(true)

    store.toggle()
    expect(store.enabled).toBe(false)
    expect(memoryStorage.getItem('keiro.sound')).toBe('false')

    store.setEnabled(true)
    expect(store.enabled).toBe(true)
    expect(memoryStorage.getItem('keiro.sound')).toBe('true')
  })

  it('registers and tears down global sound listeners safely without AudioContext', () => {
    const store = useSoundStore()
    const cleanup = store.initGlobalSoundListeners()

    const button = document.createElement('button')
    document.body.appendChild(button)
    expect(() => button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))).not.toThrow()

    cleanup()
    button.remove()
  })
})
