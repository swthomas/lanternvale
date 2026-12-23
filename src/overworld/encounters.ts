/** First-person bridge planks and treasure-chest lock. Pure round data. */
import { pick, shuffle, tierFor, TIER_WORDS } from './tiers.ts'

export const BRIDGE_ROUNDS = 3
export const CHEST_ROUNDS = 3

export type ChoiceRound = {
  prompt: string
  answer: string
  choices: string[]
}

export type EncounterGame = {
  kind: 'bridge' | 'chest'
  rounds: ChoiceRound[]
  index: number
  caught: number
  wait: number
  done: boolean
  message: '' | 'try' | 'yes'
}

function lettersFor(level: number): string[] {
  const tier = tierFor(level)
  if (tier === 1) return ['S', 'A', 'T', 'P', 'I', 'N', 'M', 'D']
  return TIER_WORDS[tier]
}

export function bridgeRounds(level: number, rng: () => number = Math.random): ChoiceRound[] {
  const pool = lettersFor(level)
  return Array.from({ length: BRIDGE_ROUNDS }, () => {
    const answer = pick(pool, rng)
    const choices = shuffle([answer, ...shuffle(pool.filter((item) => item !== answer), rng).slice(0, 2)], rng)
    return { prompt: answer, answer, choices }
  })
}

function mathPrompt(level: number, index: number): { prompt: string; answer: number } {
  const tier = tierFor(level)
  if (tier === 1) {
    const answer = 2 + ((index * 2) % 8)
    return { prompt: `Count ${answer}`, answer }
  }
  if (tier === 2) {
    const a = 4 + index
    const b = 1 + index
    return index % 2 === 0 ? { prompt: `${a} + ${b}`, answer: a + b } : { prompt: `${a + 2} - ${b}`, answer: a + 2 - b }
  }
  if (tier === 3) {
    const a = 12 + index
    const b = 3 + index
    return index % 2 === 0 ? { prompt: `${a} + ${b}`, answer: a + b } : { prompt: `${a + 4} - ${b}`, answer: a + 4 - b }
  }
  const items = [
    { prompt: '2, 4, 6, ?', answer: 8 },
    { prompt: '? + 4 = 11', answer: 7 },
    { prompt: '5, 10, 15, ?', answer: 20 },
  ]
  return items[index % items.length]!
}

export function chestRounds(level: number, rng: () => number = Math.random): ChoiceRound[] {
  return Array.from({ length: CHEST_ROUNDS }, (_, index) => {
    const item = mathPrompt(level, index)
    const answer = String(item.answer)
    const choices = new Set<string>([answer])
    let n = 1
    while (choices.size < 3) {
      choices.add(String(Math.max(0, item.answer + (n % 2 === 0 ? n : -n))))
      n += 1
    }
    return { prompt: item.prompt, answer, choices: shuffle([...choices], rng) }
  })
}

export function startEncounter(kind: 'bridge' | 'chest', level: number, rng: () => number = Math.random): EncounterGame {
  return {
    kind,
    rounds: kind === 'bridge' ? bridgeRounds(level, rng) : chestRounds(level, rng),
    index: 0,
    caught: 0,
    wait: 0,
    done: false,
    message: '',
  }
}

export function currentEncounter(game: EncounterGame): ChoiceRound | null {
  if (game.done) return null
  return game.rounds[game.index] ?? null
}

export function tapEncounter(game: EncounterGame, choice: string): { game: EncounterGame; event: 'wrong' | 'right' | null } {
  if (game.done || game.wait > 0) return { game, event: null }
  const round = currentEncounter(game)
  if (!round) return { game, event: null }
  if (choice !== round.answer) return { game: { ...game, message: 'try' }, event: 'wrong' }
  return { game: { ...game, caught: game.caught + 1, wait: 0.7, message: 'yes' }, event: 'right' }
}

export function tickEncounter(game: EncounterGame, dt: number): EncounterGame {
  if (game.wait <= 0) return game
  const wait = Math.max(0, game.wait - dt)
  if (wait > 0) return { ...game, wait }
  const index = game.index + 1
  if (index >= game.rounds.length) return { ...game, index, wait: 0, done: true, message: '' }
  return { ...game, index, wait: 0, message: '' }
}

export function encounterBoxes(game: EncounterGame, width: number, height: number): { id: string; x: number; y: number; w: number; h: number }[] {
  const round = currentEncounter(game)
  if (!round || game.done) return []
  const count = round.choices.length
  const gap = 16
  const w = Math.min(width * 0.22, (width * 0.78 - gap * (count - 1)) / count)
  const h = Math.min(72, height * 0.12)
  const total = count * w + (count - 1) * gap
  const x0 = (width - total) / 2
  const y = height - Math.max(64, height * 0.075) - h - 28
  return round.choices.map((id, index) => ({ id, x: x0 + index * (w + gap), y, w, h }))
}
