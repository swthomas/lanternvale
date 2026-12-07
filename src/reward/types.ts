/** Boards, balloons, and pumpkins only. Fishing collects a fish. An animal is never a target. */
export const TARGET_KINDS = ['board', 'balloon', 'pumpkin'] as const
export type TargetKind = (typeof TARGET_KINDS)[number]

export function isAllowedTarget(kind: string): kind is TargetKind {
  return (TARGET_KINDS as readonly string[]).includes(kind)
}

export type RewardId = 'throws' | 'targets' | 'fishing'

export interface RewardRound {
  readonly id: RewardId
  update(dt: number): void
  press(): void
  stop(): void
  draw(g: CanvasRenderingContext2D, w: number, h: number): void
  finished(): boolean
  score(): number
}
