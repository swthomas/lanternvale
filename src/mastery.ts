import { cleanWardrobe } from './shop.ts'

export const STREAK_TO_MASTER = 5
export const SESSION_CHOICES = [5, 10, 15] as const
export type SessionMinutes = (typeof SESSION_CHOICES)[number]

export type TaskProgress = {
  correctInARow: number
  mastered: boolean
  answered: number
  correct: number
}

export type WorldHero = 'boy' | 'girl'

export type WorldSave = {
  hero: WorldHero | null
  stars: number
  lit: { letters: number; numbers: number; reward: number; hunt: number }
  coins: string[]
  stickers: string[]
  muted: boolean
  /** Letters collected in order. 0 means the next letter is A. 26 means Z is done. */
  alphabet: number
  /** Reward rounds already played. One is earned after every five letters, up to five. */
  rewardsClaimed: number
  /** Coins in hand. Guide coins add to this. A wrong letter spends a few. */
  purse: number
  /** Correct capital/lowercase matches. */
  matchCorrect: number
  /** Basketball shots waiting from those matches. */
  shotsLeft: number
  /** Reward games that have already shown the hand-pointer demo. */
  demos: string[]
  /** 1 alphabet through 24 story quests. */
  level: number
  level1Done: boolean
  level2Done: boolean
  level3Done: boolean
  level4Done: boolean
  level5Done: boolean
  level6Done: boolean
  level7Done: boolean
  level8Done: boolean
  level9Done: boolean
  level10Done: boolean
  level11Done: boolean
  level12Done: boolean
  level13Done: boolean
  level14Done: boolean
  level15Done: boolean
  level16Done: boolean
  level17Done: boolean
  level18Done: boolean
  level19Done: boolean
  level20Done: boolean
  level21Done: boolean
  level22Done: boolean
  level23Done: boolean
  /** Parent switch. Off until a grown-up turns microphone read-aloud on. */
  micReadAloud: boolean
  unlockedHats: string[]
  equippedHat: string
  unlockedCompanions: string[]
  equippedCompanion: string
  mathIndex: number
  buildingStamps: string[]
  missedLetters: string[]
  missedWords: string[]
  listenOrder: string[]
  listenIndex: number
  soundIndex: number
  wordIndex: number
  /** Pinecrest creek bridge stays repaired for this profile. */
  bridgeFixed: boolean
  /** Levels 1 through 49 marked complete. Old saves fill this from levelNDone. */
  levelsDone: number[]
  dailyDate: string
  dailyDone: string[]
  dailyClaimed: boolean
}

export type SaveData = {
  letters: TaskProgress
  numbers: TaskProgress
  sessionMinutes: SessionMinutes
  sessionStartedAt: number | null
  stoppedOn: string | null
  world: WorldSave
}

export function emptyProgress(): TaskProgress {
  return { correctInARow: 0, mastered: false, answered: 0, correct: 0 }
}

export function emptyWorld(): WorldSave {
  return {
    hero: null,
    stars: 0,
    lit: { letters: 0, numbers: 0, reward: 0, hunt: 0 },
    coins: [],
    stickers: [],
    muted: false,
    alphabet: 0,
    rewardsClaimed: 0,
    purse: 0,
    matchCorrect: 0,
    shotsLeft: 0,
    demos: [],
    level: 1,
    level1Done: false,
    level2Done: false,
    level3Done: false,
    level4Done: false,
    level5Done: false,
    level6Done: false,
    level7Done: false,
    level8Done: false,
    level9Done: false,
    level10Done: false,
    level11Done: false,
    level12Done: false,
    level13Done: false,
    level14Done: false,
    level15Done: false,
    level16Done: false,
    level17Done: false,
    level18Done: false,
    level19Done: false,
    level20Done: false,
    level21Done: false,
    level22Done: false,
    level23Done: false,
    micReadAloud: false,
    unlockedHats: ['safari'],
    equippedHat: 'safari',
    unlockedCompanions: [],
    equippedCompanion: '',
    mathIndex: 0,
    buildingStamps: [],
    missedLetters: [],
    missedWords: [],
    listenOrder: [],
    listenIndex: 0,
    soundIndex: 0,
    wordIndex: 0,
    bridgeFixed: false,
    levelsDone: [],
    dailyDate: '',
    dailyDone: [],
    dailyClaimed: false,
  }
}

export function emptySave(): SaveData {
  return {
    letters: emptyProgress(),
    numbers: emptyProgress(),
    sessionMinutes: 10,
    sessionStartedAt: null,
    stoppedOn: null,
    world: emptyWorld(),
  }
}

export function recordAnswer(progress: TaskProgress, ok: boolean): TaskProgress {
  const correctInARow = ok ? progress.correctInARow + 1 : 0
  return {
    correctInARow,
    mastered: progress.mastered || correctInARow >= STREAK_TO_MASTER,
    answered: progress.answered + 1,
    correct: progress.correct + (ok ? 1 : 0),
  }
}

export function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isHardStopped(save: SaveData, now: Date): boolean {
  return save.stoppedOn === dayKey(now)
}

/** Clears today's stop and the clock. Progress, stars, and the chosen length stay. */
export function clearTodayTimer(save: SaveData): SaveData {
  return {
    ...save,
    stoppedOn: null,
    sessionStartedAt: null,
  }
}

/**
 * The daily play-time break. Off for now so a child can keep playing.
 * Set this to true to bring the break screen back.
 */
export const PLAY_CAP_ENABLED = false

/**
 * True when this page should not enforce the play-time break.
 * `?nocap=1` forces it off. `?cap=1` forces it on. Otherwise it follows PLAY_CAP_ENABLED.
 */
export function isCapDisabled(nocap: string | null, cap: string | null = null): boolean {
  if (nocap === '1') return true
  if (cap === '1') return false
  return !PLAY_CAP_ENABLED
}

/** True when the child should see the end screen. A disabled cap never blocks. */
export function sessionBlocked(save: SaveData, now: Date, capDisabled: boolean): boolean {
  if (capDisabled) return false
  if (isHardStopped(save, now)) return true
  if (save.sessionStartedAt == null) return false
  return now.getTime() >= save.sessionStartedAt + save.sessionMinutes * 60_000
}

/** The save must already say the gate is open when the last letter is recorded. */
export function rememberLevelClear(already: boolean, finished: boolean): boolean {
  return already || finished
}

export function isSessionChoice(value: number): value is SessionMinutes {
  return value === 5 || value === 10 || value === 15
}

function readWorld(value: unknown): WorldSave {
  const blank = emptyWorld()
  if (!value || typeof value !== 'object') return blank
  const row = value as Partial<WorldSave>
  const lit = row.lit && typeof row.lit === 'object' ? row.lit : blank.lit
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : 0)
  return {
    hero: row.hero === 'boy' || row.hero === 'girl' ? row.hero : null,
    stars: num(row.stars),
    lit: {
      letters: num(lit.letters),
      numbers: num(lit.numbers),
      reward: num(lit.reward),
      hunt: num(lit.hunt),
    },
    coins: Array.isArray(row.coins) ? row.coins.filter((item): item is string => typeof item === 'string') : [],
    stickers: Array.isArray(row.stickers) ? row.stickers.filter((item): item is string => typeof item === 'string') : [],
    muted: row.muted === true,
    alphabet: clampCount(row.alphabet, 26),
    rewardsClaimed: clampCount(row.rewardsClaimed, 5),
    purse: clampCount(row.purse, 999),
    matchCorrect: clampCount(row.matchCorrect, 999),
    shotsLeft: clampCount(row.shotsLeft, 99),
    demos: Array.isArray(row.demos) ? row.demos.filter((item): item is string => item === 'throws' || item === 'targets' || item === 'fishing') : [],
    level: typeof row.level === 'number' && row.level >= 1 && row.level <= 50 ? Math.floor(row.level) : 1,
    level1Done: row.level1Done === true,
    level2Done: row.level2Done === true,
    level3Done: row.level3Done === true,
    level4Done: row.level4Done === true,
    level5Done: row.level5Done === true,
    level6Done: row.level6Done === true,
    level7Done: row.level7Done === true,
    level8Done: row.level8Done === true,
    level9Done: row.level9Done === true,
    level10Done: row.level10Done === true,
    level11Done: row.level11Done === true,
    level12Done: row.level12Done === true,
    level13Done: row.level13Done === true,
    level14Done: row.level14Done === true,
    level15Done: row.level15Done === true,
    level16Done: row.level16Done === true,
    level17Done: row.level17Done === true,
    level18Done: row.level18Done === true,
    level19Done: row.level19Done === true,
    level20Done: row.level20Done === true,
    level21Done: row.level21Done === true,
    level22Done: row.level22Done === true,
    level23Done: row.level23Done === true,
    micReadAloud: row.micReadAloud === true,
    ...(() => {
      const wardrobe = cleanWardrobe(
        {
          unlockedHats: Array.isArray(row.unlockedHats) ? (row.unlockedHats.filter((item): item is string => typeof item === 'string') as never) : ['safari'],
          equippedHat: typeof row.equippedHat === 'string' ? (row.equippedHat as never) : 'safari',
          unlockedCompanions: Array.isArray(row.unlockedCompanions) ? (row.unlockedCompanions.filter((item): item is string => typeof item === 'string') as never) : [],
          equippedCompanion: typeof row.equippedCompanion === 'string' ? (row.equippedCompanion as never) : '',
        },
        num(row.purse),
      )
      return {
        unlockedHats: wardrobe.unlockedHats,
        equippedHat: wardrobe.equippedHat,
        unlockedCompanions: wardrobe.unlockedCompanions,
        equippedCompanion: wardrobe.equippedCompanion,
      }
    })(),
    mathIndex: clampCount(row.mathIndex, 20),
    buildingStamps: Array.isArray(row.buildingStamps)
      ? row.buildingStamps.filter((item): item is string => typeof item === 'string').slice(0, 8)
      : [],
    missedLetters: Array.isArray(row.missedLetters) ? row.missedLetters.filter((item): item is string => typeof item === 'string').slice(0, 12) : [],
    missedWords: Array.isArray(row.missedWords) ? row.missedWords.filter((item): item is string => typeof item === 'string').slice(0, 12) : [],
    listenOrder: Array.isArray(row.listenOrder)
      ? row.listenOrder.filter((item): item is string => typeof item === 'string' && item.length === 1).map((item) => item.toUpperCase())
      : [],
    listenIndex: clampCount(row.listenIndex, 10),
    soundIndex: clampCount(row.soundIndex, 26),
    wordIndex: clampCount(row.wordIndex, 20),
    bridgeFixed: row.bridgeFixed === true,
    levelsDone: (() => {
      const done = new Set<number>()
      if (Array.isArray(row.levelsDone)) {
        for (const item of row.levelsDone) if (typeof item === 'number' && item >= 1 && item <= 49) done.add(Math.floor(item))
      }
      for (let level = 1; level <= 23; level++) {
        if ((row as Record<string, unknown>)[`level${level}Done`] === true) done.add(level)
      }
      return [...done].sort((a, b) => a - b)
    })(),
    dailyDate: typeof row.dailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.dailyDate) ? row.dailyDate : '',
    dailyDone: Array.isArray(row.dailyDone) ? row.dailyDone.filter((item): item is string => typeof item === 'string').slice(0, 3) : [],
    dailyClaimed: row.dailyClaimed === true,
  }
}

function clampCount(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.min(max, Math.floor(value)))
}

function readProgress(value: unknown): TaskProgress {
  const blank = emptyProgress()
  if (!value || typeof value !== 'object') return blank
  const row = value as Partial<TaskProgress>
  return {
    correctInARow: typeof row.correctInARow === 'number' ? row.correctInARow : 0,
    mastered: row.mastered === true,
    answered: typeof row.answered === 'number' ? row.answered : 0,
    correct: typeof row.correct === 'number' ? row.correct : 0,
  }
}

export function loadSave(raw: string | null): SaveData {
  if (!raw) return emptySave()
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const minutes = typeof parsed.sessionMinutes === 'number' ? parsed.sessionMinutes : 10
    return {
      letters: readProgress(parsed.letters),
      numbers: readProgress(parsed.numbers),
      sessionMinutes: isSessionChoice(minutes) ? minutes : 10,
      sessionStartedAt: typeof parsed.sessionStartedAt === 'number' ? parsed.sessionStartedAt : null,
      stoppedOn: typeof parsed.stoppedOn === 'string' ? parsed.stoppedOn : null,
      world: readWorld(parsed.world),
    }
  } catch {
    return emptySave()
  }
}

export const STORAGE_KEY = 'lanternvale.v1'
