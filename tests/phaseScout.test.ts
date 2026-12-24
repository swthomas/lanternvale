import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PLAY_CAP_ENABLED } from '../src/mastery.ts'
import { finishPop, startPop, tapBalloon } from '../src/overworld/popBalloons.ts'

test('index.html ships an inline favicon so /favicon.ico never 404s', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /rel="icon"/)
  assert.match(html, /data:image\/svg\+xml/)
  assert.match(html, /Hold 2s/)
})

test('play cap stays off and the grown-ups timer resets stay hidden with it', () => {
  assert.equal(PLAY_CAP_ENABLED, false)
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')
  assert.match(html, /Reset today's timer/)
  assert.match(html, /Let them play again today/)
  assert.match(main, /resetToday\.hidden = noCap/)
  assert.match(main, /againButton\.hidden = noCap/)
  assert.match(html, /Phonicademy/)
  assert.match(html, /pixel-boy, Ninja Adventure/)
})

test('repeated Finish taps never reopen or unstick a balloon round', () => {
  let game = startPop(1)
  game = finishPop(game)
  assert.equal(game.done, false)
  assert.match(game.message, /pop 1 more/)
  game = tapBalloon(game, 0)
  game = tapBalloon(game, 1)
  game = finishPop(game)
  assert.equal(game.done, false)
  assert.equal(game.popped.filter(Boolean).length, 0, 'too many resets the balloons so the child can try again')
  game = tapBalloon(game, 2)
  game = finishPop(game)
  assert.equal(game.done, true)
  const again = finishPop(game)
  assert.equal(again.done, true)
  assert.equal(again, game)
  for (let i = 0; i < 8; i++) game = finishPop(game)
  assert.equal(game.done, true)
})
