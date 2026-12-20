import { clipUrl } from '../audio.ts'

const CLIPS = {
  coin: 'sfx-coin.m4a',
  chime: 'sfx-chime.m4a',
  door: 'sfx-door.m4a',
  step: 'sfx-step.m4a',
  soft: 'sfx-soft.m4a',
  swish: 'sfx-swish.m4a',
  cheer: 'sfx-cheer.m4a',
  boing: 'sfx-boing.m4a',
} as const

type ClipName = keyof typeof CLIPS

/** Short CC0 effects. Counts a play even if the device is silent, so tests can see it. */
export class Sfx {
  private music: HTMLAudioElement | null = null
  muted = false
  coinPlays = 0

  unlock(): void {
    // The hero tap is the gesture that lets later clips play.
  }

  async load(): Promise<void> {
    this.unlock()
  }

  private play(name: ClipName, gain = 0.45): void {
    if (name === 'coin') this.coinPlays += 1
    if (this.muted) return
    const audio = new Audio(clipUrl(CLIPS[name]))
    audio.volume = gain
    void audio.play().catch(() => undefined)
  }

  coin(): void {
    this.play('coin', 0.5)
  }

  chime(): void {
    this.play('chime', 0.55)
  }

  door(): void {
    this.play('door', 0.45)
  }

  bump(): void {
    this.play('soft', 0.35)
  }

  step(): void {
    this.play('step', 0.22)
  }

  swish(): void {
    this.play('swish', 0.4)
  }

  cheer(): void {
    this.play('cheer', 0.4)
  }

  boing(): void {
    this.play('boing', 0.45)
  }

  /** Rising major-chord harp, synthesized so the celebration adds no audio files. */
  harp(): void {
    if (this.muted) return
    const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const start = ctx.currentTime + index * 0.12
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.58)
    })
    window.setTimeout(() => void ctx.close(), 1200)
  }

  startMusic(): void {
    if (!this.music) {
      this.music = new Audio(clipUrl('music-village.m4a'))
      this.music.loop = true
      this.music.volume = 0.22
    }
    this.music.muted = this.muted
    if (!this.muted) void this.music.play().catch(() => undefined)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.music) {
      this.music.muted = muted
      if (muted) this.music.pause()
      else void this.music.play().catch(() => undefined)
    }
  }

  duck(down: boolean): void {
    if (this.music) this.music.volume = down ? 0.05 : 0.22
  }
}
