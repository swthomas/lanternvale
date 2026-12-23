/** Daily Adventure Quest. Three calm steps, one bonus pouch, no streaks. */
import { stageFor } from './curriculum.ts'

export type DailyStep = {
  id: string
  kind: 'practice' | 'phonics' | 'math'
  label: string
  go: string
}

export type DailyQuest = {
  date: string
  steps: [DailyStep, DailyStep, DailyStep]
}

export type DailySave = {
  dailyDate: string
  dailyDone: string[]
  dailyClaimed: boolean
}

const PHONICS = [
  { go: 'treehouse', label: 'Fish for letters at the Treehouse' },
  { go: 'lighthouse', label: 'Build a word at the Lighthouse' },
  { go: 'cottage', label: 'Match twins at the Cottage' },
  { go: 'market', label: 'Trade words at the Market' },
  { go: 'barn', label: 'Sort words at the Barn' },
  { go: 'bridge', label: 'Repair the Pinecrest bridge' },
  { go: 'lodge', label: 'Light the Ranger Lodge lanterns' },
] as const

const MATH = [
  { go: 'targets', label: 'Pop math targets at the Range' },
  { go: 'bakery', label: 'Fill a bakery order' },
  { go: 'chest', label: 'Open the Pinecrest treasure chest' },
  { go: 'campfire', label: 'Count by the mountain campfire' },
] as const

const STAGE_FOCUS: Record<number, string[]> = {
  1: ['S', 'A', 'T', 'P', 'I'],
  2: ['M', 'D', 'G', 'O', 'C'],
  3: ['S', 'H', 'C', 'T', 'K'],
  4: ['B', 'L', 'R', 'F', 'E'],
  5: ['A', 'E', 'O', 'R', 'I'],
  6: ['A', 'E', 'O', 'R', 'I'],
}

export function localDate(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function hash(text: string): number {
  let value = 2166136261
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

export function trickyFocus(missed: string[], level: number): string[] {
  const letters = missed.map((item) => item.toUpperCase()).filter((item) => /^[A-Z]$/.test(item))
  if (letters.length) return [...new Set(letters)].slice(0, 5)
  return STAGE_FOCUS[stageFor(level)] ?? STAGE_FOCUS[1]!
}

export function buildDailyQuest(date: string, profileId: string, missed: string[], level: number): DailyQuest {
  const seed = hash(`${date}|${profileId}`)
  const focus = trickyFocus(missed, level)
  const phonics = PHONICS[seed % PHONICS.length]!
  const math = MATH[Math.floor(seed / 7) % MATH.length]!
  return {
    date,
    steps: [
      { id: 'practice', kind: 'practice', label: `Practice ${focus.join(', ')}`, go: 'practice' },
      { id: `phonics-${phonics.go}`, kind: 'phonics', label: phonics.label, go: phonics.go },
      { id: `math-${math.go}`, kind: 'math', label: math.label, go: math.go },
    ],
  }
}

export function freshDaily(date: string, saved: DailySave): DailySave {
  if (saved.dailyDate === date) return { dailyDate: date, dailyDone: saved.dailyDone.slice(), dailyClaimed: saved.dailyClaimed }
  return { dailyDate: date, dailyDone: [], dailyClaimed: false }
}

export function markDailyStep(saved: DailySave, stepId: string): DailySave {
  if (saved.dailyDone.includes(stepId)) return saved
  return { ...saved, dailyDone: [...saved.dailyDone, stepId] }
}

export function dailyComplete(quest: DailyQuest, saved: DailySave): boolean {
  return quest.steps.every((step) => saved.dailyDone.includes(step.id))
}

/** Returns the bonus to add. Zero if the pouch was already claimed or the quest is unfinished. */
export function claimDailyBonus(quest: DailyQuest, saved: DailySave): { saved: DailySave; bonus: number } {
  if (saved.dailyClaimed || !dailyComplete(quest, saved)) return { saved, bonus: 0 }
  return { saved: { ...saved, dailyClaimed: true }, bonus: 10 }
}

export function stepMatches(step: DailyStep, activity: string): boolean {
  if (step.kind === 'practice') return activity === 'hut' || activity === 'practice'
  return step.go === activity
}
