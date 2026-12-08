import assert from 'node:assert/strict'
import { test } from 'node:test'
import { endLine, GAME_GOAL } from '../src/reward/letter-play.ts'
import { fly, judgeHoop, type HoopMark } from '../src/reward/hoops.ts'

const from = { x: 400, y: 520 }
const upper: HoopMark = { id: 'upper', x: 240, y: 140, half: 36 }
const lower: HoopMark = { id: 'lower', x: 560, y: 140, half: 36 }

function madeShot(hoop: HoopMark): { angle: number; power: number } | null {
  for (let angle = -1.1; angle <= 1.1; angle += 0.08) {
    for (let power = 0.4; power <= 1; power += 0.05) {
      if (judgeHoop(fly(from, angle, power, 700), hoop) === 'swish') return { angle, power }
    }
  }
  return null
}

test('the end card uses each game total', () => {
  assert.equal(GAME_GOAL.throws, 3)
  assert.equal(GAME_GOAL.targets, 4)
  assert.equal(GAME_GOAL.fishing, 4)
  assert.equal(endLine(2, GAME_GOAL.throws), '2 of 3')
  assert.equal(endLine(4, GAME_GOAL.targets), '4 of 4')
  assert.equal(endLine(4, GAME_GOAL.fishing), '4 of 4')
  assert.notEqual(endLine(4, GAME_GOAL.targets), '4 of 3')
})

test('an aimed shot can swish, and a shot aimed away is a miss', () => {
  const shot = madeShot(upper)
  assert.ok(shot, 'some aim and power reach the capital hoop')
  assert.equal(judgeHoop(fly(from, shot.angle, shot.power, 700), upper), 'swish')
  assert.notEqual(judgeHoop(fly(from, shot.angle + 0.8, shot.power, 700), upper), 'swish')
  assert.notEqual(judgeHoop(fly(from, shot.angle, 0.05, 700), upper), 'swish')
})

test('a make in one hoop is not a make in the other', () => {
  const shot = madeShot(upper)
  assert.ok(shot)
  const samples = fly(from, shot.angle, shot.power, 700)
  assert.equal(judgeHoop(samples, upper), 'swish')
  assert.notEqual(judgeHoop(samples, lower), 'swish')
})
