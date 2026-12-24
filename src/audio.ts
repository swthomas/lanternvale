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

export function clipUrl(file: string): string {
  let name = file
  if (file.endsWith('.mp3') || file.endsWith('.ogg')) {
    // MP3 plays on Safari and Chromium. Shipping one copy keeps the build small.
    name = `${file.replace(/\.(mp3|ogg)$/, '')}.mp3`
  }
  return `${import.meta.env.BASE_URL}audio/${name}`
}

export function letterFile(letter: string): string {
  return `letter-${letter.toUpperCase()}.mp3`
}

/** Grapheme to the Phonicademy clip name. q uses the qu sound. */
const PHONEME_CLIP: Record<string, string> = {
  a: 'a', b: 'b', c: 'c', d: 'd', e: 'e', f: 'f', g: 'g', h: 'h', i: 'i', j: 'j', k: 'k', l: 'l', m: 'm',
  n: 'n', o: 'o', p: 'p', q: 'qu', r: 'r', s: 's', t: 't', u: 'u', v: 'v', w: 'w', x: 'x', y: 'y', z: 'z',
  qu: 'qu', ch: 'ch', sh: 'sh', th: 'th', 'th-voiced': 'th-voiced', wh: 'w', ck: 'k',
  ng: 'ng', nk: 'nk', ai: 'ai', ay: 'ai', ee: 'ee', ea: 'ee', igh: 'igh', oa: 'oa',
  'u-e': 'u-e', ue: 'u-e', oo: 'oo', 'oo-book': 'oo-book',
  ar: 'ar', or: 'or', er: 'ur', ir: 'ur', ur: 'ur',
  ow: 'ow', ou: 'ow', oi: 'oi', oy: 'oi', aw: 'aw', au: 'aw',
  ear: 'ear', air: 'air', ure: 'ure', zh: 'zh',
}

/** Human phoneme clip for a letter, digraph, or vowel team. Null when there is no clip. */
export function phonemeSoundFile(grapheme: string): string | null {
  const clip = PHONEME_CLIP[grapheme.trim().toLowerCase()]
  return clip ? `sound-${clip}.mp3` : null
}

/** Phonicademy phoneme for one letter or grapheme. Not a letter name. */
export function soundFile(letter: string): string {
  return phonemeSoundFile(letter) ?? `sound-${letter.toLowerCase()}.mp3`
}

/** Letter-name prompt: the human letter clip, with no AI "Find" carrier. */
export function letterNameFiles(letter: string): string[] {
  return [letterFile(letter)]
}

/** Clean celebration: yes, then the human letter name. Never the old found-X clip. */
export function foundLetterFiles(letter: string): string[] {
  return ['say-yes.m4a', letterFile(letter)]
}

/** Wrong tap: a clean miss cue, the tapped letter, then the target letter. */
export function wrongLetterFiles(picked: string, need: string): string[] {
  return ['say-not-it.mp3', letterFile(picked), letterFile(need)]
}

/**
 * Audio for a quest prompt. `files` are human clips. `tts` is set only for
 * whole words, sentences, and math, which stay on browser speech.
 */
export function questAudioPlan(level: number, text: string, answer: string, kind: string): { files: string[] | null; tts: string | null } {
  const soundLevel = level === 17 || level === 18 || level === 20 || level === 21 || (level === 25 && answer.length === 1 && text.length === 1)
  if (soundLevel) return { files: [soundFile(answer)], tts: null }
  if (/^[A-Za-z]$/.test(answer) && (/^find\b/i.test(text) || text.length === 1)) return { files: letterNameFiles(answer), tts: null }
  const team = phonemeSoundFile(answer)
  if (team && answer.length > 1 && answer.length <= 4 && kind !== 'story') return { files: [team], tts: null }
  return { files: null, tts: text }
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
