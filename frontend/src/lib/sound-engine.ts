/**
 * Keiro Web Audio Tactile Sound Engine
 * Zero external audio assets — 100% offline-capable procedural synthesis with
 * distinct, subtle, non-fatiguing micro-sounds for hover, click, and typing.
 */

type AudioContextConstructor = typeof AudioContext

function resolveAudioContextCtor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') {
    return null
  }
  const win = window as Window & {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }
  return win.AudioContext ?? win.webkitAudioContext ?? null
}

class KeiroSoundEngine {
  private ctx: AudioContext | null = null
  private noiseBuffer: AudioBuffer | null = null

  private ensureContext(): AudioContext | null {
    const Ctor = resolveAudioContextCtor()
    if (!Ctor) {
      return null
    }
    if (!this.ctx) {
      this.ctx = new Ctor()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Autoplay policy may block until first user gesture; ignore silently.
      })
    }
    return this.ctx
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer
    }
    const length = Math.floor(ctx.sampleRate * 0.05)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1
    }
    this.noiseBuffer = buffer
    return buffer
  }

  /**
   * Hover: whisper-soft airy high-frequency tick (~14ms).
   */
  public playHover(): void {
    const ctx = this.ensureContext()
    if (!ctx || ctx.state !== 'running') {
      return
    }

    const now = ctx.currentTime

    // Delicate high sine micro-blip
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(1180, now)
    osc.frequency.exponentialRampToValueAtTime(1540, now + 0.014)

    oscGain.gain.setValueAtTime(0.0001, now)
    oscGain.gain.linearRampToValueAtTime(0.024, now + 0.003)
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016)

    osc.connect(oscGain)
    oscGain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.018)

    // Ultra-subtle high-pass air transient
    const noise = ctx.createBufferSource()
    noise.buffer = this.getNoiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.setValueAtTime(4200, now)
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.012, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.01)

    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(ctx.destination)
    noise.start(now)
    noise.stop(now + 0.012)
  }

  /**
   * Click: crisp woody mechanical switch press (~32ms).
   */
  public playClick(): void {
    const ctx = this.ensureContext()
    if (!ctx) {
      return
    }

    const now = ctx.currentTime

    // Tactile low-mid switch body
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(340, now)
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.028)

    oscGain.gain.setValueAtTime(0.0001, now)
    oscGain.gain.linearRampToValueAtTime(0.085, now + 0.002)
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032)

    osc.connect(oscGain)
    oscGain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.035)

    // Sharp mechanical snap transient
    const noise = ctx.createBufferSource()
    noise.buffer = this.getNoiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(2350, now)
    filter.Q.setValueAtTime(2.2, now)
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.042, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.01)

    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(ctx.destination)
    noise.start(now)
    noise.stop(now + 0.012)
  }

  /**
   * Type: warm damped mechanical keycap thock with organic pitch variation (~22ms).
   */
  public playType(key?: string): void {
    const ctx = this.ensureContext()
    if (!ctx) {
      return
    }

    const now = ctx.currentTime
    const jitter = 0.93 + Math.random() * 0.14

    const isBackspace = key === 'Backspace' || key === 'Delete'
    const isSpaceOrEnter = key === ' ' || key === 'Enter'

    const basePitch = isBackspace ? 142 : isSpaceOrEnter ? 168 : 215
    const bandFreq = isBackspace ? 880 : isSpaceOrEnter ? 1120 : 1480
    const decay = isSpaceOrEnter ? 0.028 : 0.02

    // Warm damped keycap thock
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(basePitch * jitter, now)
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.55 * jitter, now + decay)

    oscGain.gain.setValueAtTime(0.0001, now)
    oscGain.gain.linearRampToValueAtTime(isSpaceOrEnter ? 0.068 : 0.052, now + 0.002)
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + decay + 0.004)

    osc.connect(oscGain)
    oscGain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + decay + 0.006)

    // Soft PBT keycap texture transient
    const noise = ctx.createBufferSource()
    noise.buffer = this.getNoiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(bandFreq * jitter, now)
    filter.Q.setValueAtTime(1.6, now)
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.032, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014)

    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(ctx.destination)
    noise.start(now)
    noise.stop(now + 0.016)
  }

  /**
   * Subtle two-note confirmation when sound effects are enabled.
   */
  public playToggleOn(): void {
    const ctx = this.ensureContext()
    if (!ctx) {
      return
    }

    const now = ctx.currentTime
    const notes = [
      { freq: 540, offset: 0, dur: 0.045 },
      { freq: 810, offset: 0.038, dur: 0.055 },
    ]

    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(note.freq, now + note.offset)

      gain.gain.setValueAtTime(0.0001, now + note.offset)
      gain.gain.linearRampToValueAtTime(0.045, now + note.offset + 0.005)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.offset + note.dur)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + note.offset)
      osc.stop(now + note.offset + note.dur + 0.005)
    }
  }
}

export const soundEngine = new KeiroSoundEngine()
