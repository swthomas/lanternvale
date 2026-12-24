/** Boards, balloons, and pumpkins only. Fishing collects a fish. An animal is never a target. */
export const TARGET_KINDS = ['board', 'balloon', 'pumpkin'] as const
export type TargetKind = (typeof TARGET_KINDS)[number]

export function isAllowedTarget(kind: string): kind is TargetKind {
  return (TARGET_KINDS as readonly string[]).includes(kind)
}

export type RewardId = 'throws' | 'targets' | 'fishing'

export type RewardPoint = { x: number; y: number }

export type RewardSetup = {
  /** Letters the child has already found, in order. Nothing outside this set is shown. */
  known: string[]
  /** First time this game is played: show a hand tapping the right letter. */
  demo: boolean
  rng: () => number
  /** Ask for the target letter to be spoken. `intro` is true on the first trial. */
  speak: (letter: string, intro: boolean) => void
  hit?: () => void
  miss?: () => void
  /** A wrong ball on the court. Not a missed shot. */
  wrongPick?: (wanted: string) => void
}

export type CourtInput = {
  drive?: (ix: number, iy: number, dt: number) => void
  space?: (down: boolean) => void
  pointer?: (phase: 'down' | 'move' | 'up', x: number, y: number) => void
}

export interface RewardRound extends CourtInput {
  readonly id: RewardId
  update(dt: number): void
  /** A tap in canvas pixels, or null when the key has no position. */
  press(point: RewardPoint | null): void
  /** Where the correct letter is, so a key or the demo hand can point at it. */
  guide(): RewardPoint | null
  /** Basketball exposes the spoken letter and hoop taps for tests. */
  need?: () => { target: string; hoops: { letter: string; x: number; y: number; r: number }[]; phase: string; score: number; done: boolean }
  stop(): void
  draw(g: CanvasRenderingContext2D, w: number, h: number): void
  finished(): boolean
  score(): number
  /** What the end card divides by. */
  goal(): number
}
