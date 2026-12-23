import { defineStore } from 'pinia'
import { ref } from 'vue'
import { soundEngine } from '@/lib/sound-engine'

const STORAGE_KEY = 'keiro.sound'
const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="menuitem"], [role="tab"], select, summary'
const IGNORED_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'Tab',
  'Escape',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
])

function isElementDisabled(el: Element): boolean {
  if ('disabled' in el && Boolean((el as HTMLButtonElement).disabled)) {
    return true
  }
  return el.getAttribute('aria-disabled') === 'true'
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName
  if (tag === 'TEXTAREA') {
    return true
  }
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type.toLowerCase()
    return !['checkbox', 'radio', 'range', 'color', 'file', 'submit', 'button'].includes(type)
  }
  return target.isContentEditable
}

function readSoundPreference(): boolean {
  if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
    return true
  }
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === null ? true : saved === 'true'
}

function writeSoundPreference(next: boolean): void {
  if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
    localStorage.setItem(STORAGE_KEY, String(next))
  }
}

export const useSoundStore = defineStore('sound', () => {
  const enabled = ref<boolean>(readSoundPreference())

  function setEnabled(next: boolean): void {
    enabled.value = next
    writeSoundPreference(next)
    if (next) {
      soundEngine.playToggleOn()
    }
  }

  function toggle(): void {
    setEnabled(!enabled.value)
  }

  function initGlobalSoundListeners(): () => void {
    let lastHoveredEl: Element | null = null
    let lastHoverTs = 0
    let lastTypeTs = 0

    const onPointerOver = (event: PointerEvent): void => {
      if (!enabled.value || event.pointerType === 'touch') {
        return
      }
      const target = event.target
      if (!(target instanceof Element)) {
        lastHoveredEl = null
        return
      }
      const interactive = target.closest(INTERACTIVE_SELECTOR)
      if (!interactive || isElementDisabled(interactive)) {
        lastHoveredEl = null
        return
      }
      if (interactive === lastHoveredEl) {
        return
      }
      lastHoveredEl = interactive

      const now = performance.now()
      if (now - lastHoverTs < 48) {
        return
      }
      lastHoverTs = now
      soundEngine.playHover()
    }

    const onPointerDown = (event: PointerEvent): void => {
      if (!enabled.value || event.button !== 0) {
        return
      }
      const target = event.target
      if (!(target instanceof Element)) {
        return
      }
      // Let SoundToggle play its own dedicated confirmation tone
      if (target.closest('[data-sound-toggle="true"]')) {
        return
      }
      const interactive = target.closest(INTERACTIVE_SELECTOR)
      if (!interactive || isElementDisabled(interactive)) {
        return
      }
      soundEngine.playClick()
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (!enabled.value || event.ctrlKey || event.metaKey || event.altKey) {
        return
      }
      if (IGNORED_KEYS.has(event.key) || !isEditableElement(event.target)) {
        return
      }
      const now = performance.now()
      if (now - lastTypeTs < 24) {
        return
      }
      lastTypeTs = now
      soundEngine.playType(event.key)
    }

    document.addEventListener('pointerover', onPointerOver, { passive: true })
    document.addEventListener('pointerdown', onPointerDown, { passive: true })
    document.addEventListener('keydown', onKeyDown, { passive: true })

    return () => {
      document.removeEventListener('pointerover', onPointerOver)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }

  return {
    enabled,
    setEnabled,
    toggle,
    initGlobalSoundListeners,
  }
})
