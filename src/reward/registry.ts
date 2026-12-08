import { createFishing } from './fishing.ts'
import { createTargets } from './targets.ts'
import { createThrows } from './throws-round.ts'
import type { RewardId, RewardRound, RewardSetup } from './types.ts'

export type { RewardId, RewardPoint, RewardRound, RewardSetup } from './types.ts'
export { isAllowedTarget, TARGET_KINDS } from './types.ts'

export const REWARD_IDS: RewardId[] = ['throws', 'targets', 'fishing']

/** Each round teaches with letters the child has already found. */
export function createReward(id: RewardId, setup: RewardSetup): RewardRound {
  if (id === 'targets') return createTargets(setup)
  if (id === 'fishing') return createFishing(setup)
  return createThrows(setup)
}
