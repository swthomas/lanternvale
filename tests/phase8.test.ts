import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startVisit } from '../src/overworld/hutGame.ts'
import { startReel } from '../src/overworld/reelGame.ts'
import { startTwins } from '../src/overworld/twins.ts'
import { startBuilder } from '../src/overworld/wordBuilder.ts'
import { startTargets } from '../src/overworld/targetGame.ts'
import { startBarn, currentBarn } from '../src/overworld/barnGame.ts'
import { startBakery, currentBakery } from '../src/overworld/bakeryGame.ts'
import { tierFor } from '../src/overworld/tiers.ts'

const steady = () => 0.25
const hut = { id: 'hut', kind: 'hut' as const, x: 0, y: 0 }
const market = { id: 'market', kind: 'market' as const, x: 0, y: 0 }

test('building tiers follow the active level', () => {
  assert.equal(tierFor(1), 1)
  assert.equal(tierFor(25), 1)
  assert.equal(tierFor(26), 2)
  assert.equal(tierFor(39), 3)
  assert.equal(tierFor(53), 4)
  assert.equal(tierFor(65), 4)
})

test('all eight buildings make valid scaled rounds in every tier', () => {
  for (const level of [2, 15, 30, 45]) {
    const visit = startVisit(hut, steady, level)
    const marketVisit = startVisit(market, steady, level)
    for (const round of [...visit.rounds, ...marketVisit.rounds]) {
      assert.ok(round.target.length > 0)
      assert.ok(round.cards.includes(round.target))
      assert.equal(new Set(round.cards).size, round.cards.length)
      assert.ok(round.cards.every((card) => card.length > 0 && card.length <= 8))
    }
    const reel = startReel({ level, focus: 'S', pool: ['S', 'A', 'T'], missed: [] }, steady)
    assert.ok(reel.floats.some((float) => float.letter === reel.target))
    assert.ok(reel.target.length <= 6)
    const twins = startTwins(steady, level)
    assert.ok(twins.rounds.every((round) => round.cards.includes(round.target.length === 1 ? round.target.toLowerCase() : round.target)))
    const builder = startBuilder(steady, level)
    assert.ok(builder.words.every((word) => word.letters.join('').toLowerCase() === word.word && word.letters.length >= 3))
    const targets = startTargets({ level, focus: 'S', pool: ['S', 'A', 'T', 'P'] }, steady)
    assert.ok(targets.marks.some((mark) => mark.label === targets.target))
    const barn = startBarn(level, steady)
    const barnRound = currentBarn(barn)
    assert.ok(barnRound && (barnRound.answer === barnRound.left || barnRound.answer === barnRound.right || barnRound.choices.includes(barnRound.answer)))
    const bakery = startBakery(level, steady)
    const order = currentBakery(bakery)
    assert.ok(order && order.choices.includes(order.answer) && order.answer.length > 0)
  }
})
