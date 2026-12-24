import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { letterFile, phonemeSoundFile, questAudioPlan, soundFile } from '../src/audio.ts'
import { lessonFor } from '../src/overworld/curriculum.ts'
import { splitGraphemes } from '../src/graphemes.ts'
import { TIER_FISH } from '../src/overworld/tiers.ts'

const audio = new URL('../public/audio/', import.meta.url)

function clipPath(file: string): string {
  return new URL(file, audio).pathname
}

test('every letter A to Z has a human letter-name clip', () => {
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code)
    const file = letterFile(letter)
    assert.equal(file, `letter-${letter}.mp3`)
    assert.equal(existsSync(clipPath(file)), true, file)
    assert.ok(statSync(clipPath(file)).size > 2000, file)
  }
})

test('level phonics targets resolve to a phoneme clip on disk', () => {
  const targets = new Set<string>()
  for (let level = 1; level <= 65; level++) {
    for (const round of lessonFor(level).rounds) {
      if (/^[A-Za-z]+$/.test(round.answer)) targets.add(round.answer)
      if (/^[A-Za-z]+$/.test(round.find)) targets.add(round.find)
      for (const part of splitGraphemes(round.speak || round.text)) {
        for (const sound of part.sounds) targets.add(sound)
      }
    }
  }
  for (const pool of Object.values(TIER_FISH)) for (const item of pool) targets.add(item)
  for (const target of ['sh', 'ch', 'th', 'ng', 'qu', 'ai', 'ee', 'oa', 'oo', 'ar', 'or', 'ur', 'ow', 'oi', 'q']) targets.add(target)
  for (const target of targets) {
    if (target.length > 4) continue
    const file = phonemeSoundFile(target)
    if (!file) {
      assert.equal(target.length > 1 && !/^(sh|ch|th|ng|qu|ai|ee|oa|oo|ar|or|ur|ow|oi)$/i.test(target), true, target)
      continue
    }
    assert.equal(existsSync(clipPath(file)), true, `${target} -> ${file}`)
  }
  assert.equal(soundFile('q'), 'sound-qu.mp3')
  assert.equal(soundFile('sh'), 'sound-sh.mp3')
  assert.deepEqual(splitGraphemes('ship').map((part) => part.sounds), [['sh'], ['i'], ['p']])
})

test('sound-b is the replacement clip and is not silent', () => {
  const file = clipPath('sound-b.mp3')
  assert.ok(statSync(file).size > 8000)
  const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' })
  assert.ok(Number(probe) > 1)
  const ran = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'loudnorm=print_format=summary', '-f', 'null', '-'], { encoding: 'utf8' })
  const loud = `${ran.stdout}\n${ran.stderr}`
  const match = loud.match(/Input Integrated:\s+(-?[\d.]+)\s+LUFS/)
  assert.ok(match, loud)
  const lufs = Number(match?.[1])
  assert.ok(lufs > -30, `sound-b is too quiet at ${lufs} LUFS`)
  assert.ok(lufs < -10, `sound-b is unexpectedly loud at ${lufs} LUFS`)
})

test('quest audio uses human clips for letters and digraphs, and speech for words', () => {
  assert.deepEqual(questAudioPlan(2, 'Find A', 'A', 'word'), { files: ['letter-A.mp3'], tts: null })
  assert.deepEqual(questAudioPlan(17, 'S', 'S', 'word'), { files: ['sound-s.mp3'], tts: null })
  assert.deepEqual(questAudioPlan(36, 'sh', 'sh', 'word'), { files: ['sound-sh.mp3'], tts: null })
  assert.equal(questAudioPlan(36, 'ship', 'ship', 'word').tts, 'ship')
  assert.equal(questAudioPlan(33, '2 + 3 = ?', '5', 'add').tts, '2 + 3 = ?')
  assert.equal(questAudioPlan(65, 'The rain fell on the boat.', 'rain', 'story').tts, 'The rain fell on the boat.')
})
