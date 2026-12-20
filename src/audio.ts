export const CLIPS = {
  hello: 'say-hello.m4a',
  yes: 'say-yes.m4a',
  done: 'say-done.m4a',
  findSound: 'say-find-sound.m4a',
  thisSound: 'say-this-sound.m4a',
  howMany: 'say-how-many.m4a',
  findMany: 'say-find-many.m4a',
  thisMany: 'say-this-many.m4a',
  pop: 'say-pop.mp3',
  fish: 'say-fish.mp3',
  ball: 'say-ball.mp3',
  game: 'say-game.mp3',
  allLetters: 'say-all-letters.mp3',
  watch: 'say-watch.mp3',
} as const

const SOUNDS = ['s', 'a', 't', 'p', 'i', 'n'] as const
export type SoundId = (typeof SOUNDS)[number]

function prefersOgg(): boolean {
  try {
    return typeof Audio !== 'undefined' && new Audio().canPlayType('audio/ogg; codecs=vorbis') !== ''
  } catch {
    return false
  }
}

export function clipUrl(file: string): string {
  let name = file
  if (file.endsWith('.mp3') || file.endsWith('.ogg')) {
    name = `${file.replace(/\.(mp3|ogg)$/, '')}.${prefersOgg() ? 'ogg' : 'mp3'}`
  }
  return `${import.meta.env.BASE_URL}audio/${name}`
}

export function letterFile(letter: string): string {
  return `letter-${letter.toUpperCase()}.mp3`
}

/** Phonicademy phoneme for one letter. Not a letter name. */
export function soundFile(letter: string): string {
  return `sound-${letter.toLowerCase()}.mp3`
}

export function findLetterFile(letter: string): string {
  return `find-${letter.toUpperCase()}.mp3`
}

export function foundFile(letter: string): string {
  return `found-${letter.toUpperCase()}.mp3`
}

export function thatsFile(letter: string): string {
  return `thats-${letter.toUpperCase()}.mp3`
}

export function needFile(letter: string): string {
  return `need-${letter.toUpperCase()}.mp3`
}

export function phonemeFile(sound: SoundId): string {
  return `ph-${sound}.m4a`
}

export function findNameFile(letter: string): string {
  return `say-find-${letter.toUpperCase()}.m4a`
}

export function thisIsFile(letter: string): string {
  return `say-this-is-${letter.toUpperCase()}.m4a`
}

export class Voice {
  private readonly el: HTMLAudioElement
  private queue: string[] = []
  private token = 0
  unlocked = false
  onIdle: (() => void) | null = null
  onClip: ((file: string, index: number) => void) | null = null
  private played = 0

  constructor() {
    this.el = document.createElement('audio')
    this.el.preload = 'auto'
    this.el.setAttribute('playsinline', '')
  }

  play(files: string[]): void {
    this.unlocked = true
    this.token += 1
    this.queue = files.slice()
    this.played = 0
    this.el.onended = null
    this.el.onerror = null
    this.el.pause()
    this.playHead(this.token)
  }

  private playHead(token: number): void {
    if (token !== this.token) return
    const file = this.queue.shift()
    if (!file) {
      this.onIdle?.()
      return
    }
    let settled = false
    const finish = () => {
      if (settled || token !== this.token) return
      settled = true
      window.clearTimeout(safety)
      if (this.queue.length === 0) {
        this.onIdle?.()
        return
      }
      window.setTimeout(() => {
        if (token === this.token) this.playHead(token)
      }, 90)
    }
    const safety = window.setTimeout(finish, 8000)
    this.el.onended = () => finish()
    this.el.onerror = () => finish()
    this.onClip?.(file, this.played)
    this.played += 1
    this.el.src = clipUrl(file)
    const pending = this.el.play()
    if (pending) pending.catch(() => finish())
  }
}
