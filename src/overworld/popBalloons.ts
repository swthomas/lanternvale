/** Pop N balloons. The child pops, then taps Finish. Too many or too few stays on the same round. */

export const POP_BALLOONS = 10

export type PopGame = {
  need: number
  popped: boolean[]
  message: string
  done: boolean
  celebrate: number
}

export function startPop(need: number): PopGame {
  const target = Math.max(1, Math.min(POP_BALLOONS, Math.round(need) || 1))
  return { need: target, popped: Array.from({ length: POP_BALLOONS }, () => false), message: '', done: false, celebrate: 0 }
}

export function poppedCount(game: PopGame): number {
  return game.popped.filter(Boolean).length
}

export function tapBalloon(game: PopGame, index: number): PopGame {
  if (game.done || index < 0 || index >= game.popped.length) return game
  const popped = game.popped.slice()
  popped[index] = !popped[index]
  return { ...game, popped, message: '' }
}

export function finishPop(game: PopGame): PopGame {
  if (game.done) return game
  const count = poppedCount(game)
  if (count === game.need) return { ...game, done: true, message: 'Yes!', celebrate: 1.1 }
  if (count < game.need) {
    const more = game.need - count
    return { ...game, message: `You popped ${count} — pop ${more} more!` }
  }
  return { ...game, message: `That's ${count} — let's try ${game.need}!` }
}

export function popPrompt(need: number): string {
  return need === 1 ? 'Pop 1 balloon!' : `Pop ${need} balloons!`
}
