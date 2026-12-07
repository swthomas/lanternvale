import { createFishing } from './fishing.ts'
import { createTargets } from './targets.ts'
import { createThrows } from './throws-round.ts'
import type { RewardId, RewardRound } from './types.ts'

export type { RewardId, RewardRound } from './types.ts'
export { isAllowedTarget, TARGET_KINDS } from './types.ts'

export const REWARD_IDS: RewardId[] = ['throws', 'targets', 'fishing']

/** Free throws is the round the meadow opens. Targets and fishing use the same slot. */
export function createReward(id: RewardId): RewardRound {
  if (id === 'targets') return createTargets()
  if (id === 'fishing') return createFishing()
  return createThrows()
}
