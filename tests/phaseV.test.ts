import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lessonFor } from '../src/overworld/curriculum.ts'
import { bridgeRounds, lodgeRounds } from '../src/overworld/encounters.ts'
import { hidesLetterPrompt, LISTEN_LETTER, visibleQuestPrompt } from '../src/overworld/listenPrompt.ts'
import { reelPrompt, startReel } from '../src/overworld/reelGame.ts'

test('find-a-letter quests hide the target letter from the visible prompt', () => {
  for (const level of [2, 6, 9, 11, 13, 15, 17, 21, 25]) {
    for (const round of lessonFor(level).rounds) {
      if (!/^[A-Za-z]$/.test(round.answer)) continue
      if (!hidesLetterPrompt(round.text, round.answer) && round.text.length > 1 && !/^find\b/i.test(round.text)) continue
      const shown = visibleQuestPrompt(round.text, round.answer)
      assert.equal(shown, LISTEN_LETTER, `level ${level} showed ${shown}`)
      assert.equal(shown === round.answer || shown === `Find ${round.answer}`, false)
    }
  }
  assert.equal(visibleQuestPrompt('How many?', '6'), 'How many?')
  assert.equal(visibleQuestPrompt('Pop 6 balloons!', '6'), 'Pop 6 balloons!')
  assert.equal(visibleQuestPrompt('apple', 'A'), 'apple')
  assert.equal(visibleQuestPrompt('The rain fell on the boat.', 'rain'), 'The rain fell on the boat.')
})

test('reel, bridge, and lodge letter rounds do not print the target letter', () => {
  const named = startReel({ level: 1, focus: 'C', pool: ['A', 'B', 'C', 'D'], missed: [] }, () => 0.2)
  assert.equal(reelPrompt(named), LISTEN_LETTER)
  assert.equal(reelPrompt(named).includes(named.target), false)
  for (const round of bridgeRounds(4, () => 0.3)) {
    assert.equal(round.prompt, LISTEN_LETTER)
    assert.notEqual(round.prompt, round.answer)
    assert.ok(round.choices.includes(round.answer))
  }
  for (const round of lodgeRounds(8, () => 0.4)) {
    assert.equal(round.prompt.includes(round.answer) && round.answer.length === 1 && round.prompt !== LISTEN_LETTER, false)
    assert.match(round.prompt, /Listen/)
  }
})
