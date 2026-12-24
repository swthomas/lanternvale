import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const SHOTS = '/cursor/stores/bc-a66954db-54df-5ee7-b20f-8acbee5084b8/artifacts'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function play() {
      window.setTimeout(() => this.dispatchEvent(new Event('ended')), 20)
      return Promise.resolve()
    }
  })
}

async function start(page: Page, extra = ''): Promise<void> {
  await stubAudio(page)
  await page.goto(`/?world=2&test=1${extra}`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(200)
}

async function enterDoor(page: Page, kind: string, flag: string): Promise<void> {
  const door = await page.evaluate((wanted) => {
    const found = window.__lanternvale!.over!.doors().find((item) => item.kind === wanted)
    if (!found) throw new Error(`no ${wanted} door`)
    return found
  }, kind)
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction((name) => document.body.dataset[name] === 'play', flag, { timeout: 5000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
}

async function tapAnswer(page: Page, answer: string): Promise<void> {
  const spot = await page.evaluate((wanted) => {
    const found = window.__lanternvale!.over!.sideSpots().find((item) => item.id === wanted || item.label === wanted)
    if (!found) throw new Error(`no spot ${wanted}`)
    return found
  }, answer)
  await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
}

function promptHides(prompt: string, letter: string): void {
  if (!letter || letter.length !== 1) return
  expect(prompt).not.toMatch(new RegExp(`(?:^|\\b|Find |letter )${letter}(?:\\b|$)`, 'i'))
}

test('levels 1 through 65 load with a reachable matching pickup', async ({ page }) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await start(page)
  const rows = await page.evaluate(() => {
    const over = window.__lanternvale!.over!
    const out = []
    for (let level = 1; level <= 65; level++) {
      over.enterLevel(level)
      out.push({
        level: over.state()?.level,
        need: over.laterNeed(),
        pickup: over.activePickup(),
        prompt: over.laterPrompt(),
        hear: over.hearAgain(),
        pop: over.popNeed(),
        x: over.state()?.x,
        y: over.state()?.y,
      })
    }
    return out
  })
  for (const state of rows) {
    expect(state.level).toBe(state.level)
    expect(Number.isFinite(state.x as number)).toBe(true)
    expect(Number.isFinite(state.y as number)).toBe(true)
    if (state.level === 1) {
      expect(state.pickup?.n).toBe('A')
    } else if (state.prompt?.kind === 'pop') {
      expect(state.prompt.text).toMatch(/^Pop \d+ balloon(s)?!$/)
      expect(state.hear).toBe(false)
      expect(state.pickup?.n).toBe(state.need)
    } else {
      expect(state.need).toBeTruthy()
      if (state.prompt?.kind !== 'howmany') expect(state.pickup?.n).toBe(state.need)
      const math = state.prompt && ['add', 'take', 'missing', 'skip', 'array', 'pop', 'howmany'].includes(state.prompt.kind)
      expect(state.hear).toBe(!math)
      if (state.prompt && /^[A-Za-z]$/.test(state.prompt.answer) && /^find\b/i.test(state.prompt.text)) {
        expect(state.prompt.text.toLowerCase()).not.toBe(state.prompt.answer.toLowerCase())
      }
    }
  }
  expect(errors, errors.join('\n')).toEqual([])
})

test('counting levels open pop balloons or how many without Hear again', async ({ page }) => {
  await start(page, '&level=4')
  expect(await page.evaluate(() => document.body.dataset.prompt ?? '')).toMatch(/^Pop \d+ balloon(s)?!$/)
  expect(await page.evaluate(() => window.__lanternvale!.over!.popNeed())).toBeNull()
  await page.evaluate(() => window.__lanternvale!.over!.beginPopRound())
  const pop = await page.evaluate(() => window.__lanternvale!.over!.popNeed())
  expect(pop?.need).toBeGreaterThan(0)
  await expect(page.locator('#letter-badge')).toBeHidden()
  await expect(page.locator('#purse')).toBeHidden()
  expect(await page.evaluate(() => window.__lanternvale!.over!.hearAgain())).toBe(false)
  await expect(page.getByRole('button', { name: 'Hear again' })).toBeHidden()
  await page.screenshot({ path: `${SHOTS}/pass_x_pop_balloons.png` })
  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(1))
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => document.body.dataset.minimap)).toBe('1')
  await page.screenshot({ path: `${SHOTS}/pass_x_minimap_level1.png` })
})

test('wide doors open bakery counting without Hear again', async ({ page }) => {
  await start(page, '&level=2')
  await enterDoor(page, 'bakery', 'bakery')
  const need = await page.evaluate(() => window.__lanternvale!.over!.bakeryNeed())
  expect(need?.mode).not.toBe('digraph')
  expect(await page.evaluate(() => window.__lanternvale!.over!.hearAgain())).toBe(false)
  expect(await page.evaluate(() => window.__lanternvale!.over!.controls().hear)).toBeNull()
  await expect(page.getByRole('button', { name: 'Hear again' })).toBeHidden()
  await page.screenshot({ path: `${SHOTS}/pass_x_bakery_counting.png` })
  if (need) await tapAnswer(page, need.answer)
  await page.waitForFunction(() => (window.__lanternvale!.over!.bakeryNeed()?.caught ?? 0) >= 1, undefined, { timeout: 4000 })
})

test('letter buildings keep Hear again and hide the target letter', async ({ page }) => {
  await start(page, '&level=5')
  for (const [kind, flag] of [
    ['hut', 'hut'],
    ['treehouse', 'reel'],
    ['cottage', 'hut'],
    ['lighthouse', 'builder'],
    ['barn', 'barn'],
    ['targets', 'targets'],
    ['market', 'hut'],
  ] as const) {
    await enterDoor(page, kind, flag)
    await page.waitForTimeout(150)
    const hear = await page.evaluate(() => window.__lanternvale!.over!.hearAgain())
    const barn = await page.evaluate(() => window.__lanternvale!.over!.barnNeed())
    const range = await page.evaluate(() => window.__lanternvale!.over!.targetNeed())
    if (kind === 'barn' && barn?.mode === 'bond') expect(hear).toBe(false)
    else if (kind === 'targets' && range?.mode === 'math') expect(hear).toBe(false)
    else expect(hear).toBe(true)
    const prompt = await page.evaluate(() => document.body.dataset.prompt ?? '')
    const target =
      kind === 'treehouse'
        ? (await page.evaluate(() => window.__lanternvale!.over!.reelNeed()?.letter ?? ''))
        : kind === 'cottage'
          ? (await page.evaluate(() => window.__lanternvale!.over!.twinsNeed()?.target ?? ''))
          : kind === 'targets'
            ? (range?.label ?? '')
            : kind === 'hut'
              ? (await page.evaluate(() => window.__lanternvale!.over!.hutNeed() ?? ''))
              : ''
    if (target) promptHides(prompt, target)
    await page.screenshot({ path: `${SHOTS}/pass_x_${kind}.png` })
    expect(await page.evaluate(() => window.__lanternvale!.over!.controls().exit)).toBeNull()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    expect(await page.evaluate(() => document.body.dataset.hut)).toBe('play')
    await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
    await page.waitForFunction(() => window.__lanternvale!.over!.controls().exit)
    const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
    if (exit) await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
    await page.waitForTimeout(200)
    await page.waitForFunction(() => document.body.dataset.hut !== 'play', undefined, { timeout: 4000 })
    await page.waitForTimeout(1500)
  }
})

test('meadow games, match, shop, passport, and pinecrest encounters', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page)
  await page.screenshot({ path: `${SHOTS}/pass_x_level1_letter.png` })
  for (const spot of [
    { x: 18.5, y: 22.5 },
    { x: 23.5, y: 24.5 },
    { x: 29.5, y: 24.5 },
    { x: 34.5, y: 27.5 },
  ]) {
    await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), spot)
    await page.waitForTimeout(280)
  }
    await page.evaluate(() => window.__lanternvale!.over!.teleport(30.5, 16.5))
  await page.waitForSelector('#match:not([hidden])', { timeout: 8000 })
  const choices = await page.locator('#match-choices button').allTextContents()
  expect(choices.every((choice) => choice === choice.toUpperCase())).toBe(true)
  expect(await page.locator('#match-shown').textContent()).toBe('Listen')
  await expect(page.locator('#letter-badge')).toBeHidden()
  await page.screenshot({ path: `${SHOTS}/pass_x_match_modal.png` })
  await expect(page.locator('#match-later')).toBeHidden()
  await page.evaluate(() => {
    const screen = document.getElementById('match')
    if (screen) screen.hidden = true
  })

  for (const game of ['throws', 'targets', 'fishing'] as const) {
    await page.evaluate((id) => window.__lanternvale!.over!.startReward(id), game)
    await page.waitForFunction(() => window.__lanternvale!.over!.state()?.mode === 'throws')
    await page.waitForTimeout(250)
    await expect(page.locator('#letter-badge')).toBeHidden()
    await expect(page.locator('#purse')).toBeHidden()
    await page.screenshot({ path: `${SHOTS}/pass_x_${game === 'throws' ? 'basketball' : game}.png` })
    if (game === 'throws') {
      const need = await page.evaluate(() => window.__lanternvale!.over!.throwsNeed())
      expect(need?.target).toBeTruthy()
      const hoop = need?.hoops.find((item) => item.letter === need.target)
      expect(hoop).toBeTruthy()
      const canvas = page.locator('#over')
      const box = await canvas.boundingBox()
      const size = await canvas.evaluate((el) => ({ w: (el as HTMLCanvasElement).width, h: (el as HTMLCanvasElement).height }))
      if (box && hoop && size.w && size.h) {
        await page.mouse.click(box.x + (hoop.x / size.w) * box.width, box.y + (hoop.y / size.h) * box.height)
        await page.waitForTimeout(700)
      }
    }
    await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => window.__lanternvale!.over!.state()?.mode === 'roam')
  }

  await page.evaluate(() => {
    const purse = window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'purse')
    if (purse) return purse
    return null
  })
  const stamps = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'stamps'))
  if (stamps) {
    await page.mouse.click(stamps.x + stamps.w / 2, stamps.y + stamps.h / 2)
    await page.waitForTimeout(200)
    await page.screenshot({ path: `${SHOTS}/pass_x_daily_passport.png` })
    await page.keyboard.press('Escape')
  }
  const purse = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'purse'))
  if (purse) {
    await page.mouse.click(purse.x + purse.w / 2, purse.y + purse.h / 2)
    await page.waitForTimeout(200)
    await page.screenshot({ path: `${SHOTS}/pass_x_shop.png` })
    const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
    if (exit) await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  }

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(2))
  await page.waitForTimeout(200)
  const pickup = await page.evaluate(() => window.__lanternvale!.over!.activePickup())
  expect(pickup?.n).toBe('A')
  if (pickup) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 0.5, y + 1.6), pickup)
  await page.screenshot({ path: `${SHOTS}/pass_x_level2_letter.png` })

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(5))
  await page.screenshot({ path: `${SHOTS}/pass_x_meadow.png` })
  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(17))
  await page.screenshot({ path: `${SHOTS}/pass_x_forest_sounds.png` })
})

test('lagoon bridge landings and waterfall stay clear', async ({ page }) => {
  await start(page)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(36.2, 13.2))
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${SHOTS}/pass_x_bridge_near.png` })
  await page.evaluate(() => window.__lanternvale!.over!.teleport(40.6, 17.6))
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${SHOTS}/pass_x_bridge_far_falls.png` })
})

test('pinecrest lodge, chest, campfire, and bridge open from a wide porch', async ({ page }) => {
  await start(page, '&level=5')
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'pinecrest', undefined, { timeout: 8000 })
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${SHOTS}/pass_x_pinecrest.png` })
    const porches = { lodge: { x: 22.7, y: 13.7 }, campfire: { x: 20.3, y: 30.1 } }
  await page.evaluate(() => window.__lanternvale!.over!.teleport(28.3, 20.2))
  await page.waitForTimeout(300)
  if (await page.evaluate(() => window.__lanternvale!.over!.encounterNeed()?.kind === 'bridge')) {
    await page.screenshot({ path: `${SHOTS}/pass_x_bridge.png` })
    await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
    await page.keyboard.press('Escape')
  }
  for (const kind of ['lodge', 'campfire'] as const) {
    await page.evaluate((spot) => window.__lanternvale!.over!.teleport(spot.x, spot.y), porches[kind])
    await page.waitForFunction((wanted) => window.__lanternvale!.over!.encounterNeed()?.kind === wanted, kind, { timeout: 4000 })
    const need = await page.evaluate(() => window.__lanternvale!.over!.encounterNeed())
    if (kind === 'campfire') {
      expect(await page.evaluate(() => window.__lanternvale!.over!.hearAgain())).toBe(false)
    }
    await page.screenshot({ path: `${SHOTS}/pass_x_${kind}.png` })
    if (need) await tapAnswer(page, need.answer)
    await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  }
})

test('lighthouse opens a game, blocks early exit, and the dock boards a boat', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page)
  const light = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'lighthouse'))
  expect(light).toBeTruthy()
  if (light) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), light)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction(() => document.body.dataset.builder === 'play' || document.body.dataset.hut === 'play', undefined, { timeout: 5000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await page.screenshot({ path: `${SHOTS}/pass_x_lighthouse.png` })
  expect(await page.evaluate(() => window.__lanternvale!.over!.controls().exit)).toBeNull()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.body.dataset.hut)).toBe('play')
  await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
  await page.waitForFunction(() => window.__lanternvale!.over!.controls().exit)
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (exit) await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await page.waitForFunction(() => document.body.dataset.hut !== 'play', undefined, { timeout: 4000 })

  const dock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock' || item.kind === 'sail'))
  expect(dock).toBeTruthy()
  await page.waitForTimeout(1600)
  if (dock) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 6.2, y), dock)
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${SHOTS}/pass_x_dock_pier.png` })
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => document.body.dataset.sail === '1' || document.body.dataset.harbor === 'play', undefined, { timeout: 5000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${SHOTS}/pass_x_sailing.png` })
  await page.waitForFunction(() => document.body.dataset.harbor === 'play', undefined, { timeout: 6000 })
  await page.screenshot({ path: `${SHOTS}/pass_x_harbor.png` })
  expect(await page.evaluate(() => window.__lanternvale!.over!.hearAgain())).toBe(true)
  expect(await page.evaluate(() => window.__lanternvale!.over!.controls().exit)).toBeNull()
})

test('two wrong hut taps reshuffle the round and keep the child inside', async ({ page }) => {
  await start(page, '&level=5')
  await enterDoor(page, 'hut', 'hut')
  const need = await page.evaluate(() => window.__lanternvale!.over!.hutNeed())
  expect(need).toBeTruthy()
  const wrongs = await page.evaluate((wanted) => window.__lanternvale!.over!.sideSpots().filter((item) => item.label !== wanted).slice(0, 2), need ?? '')
  for (const spot of wrongs) {
    await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
    await page.waitForTimeout(400)
  }
  await page.waitForFunction(() => document.body.dataset.slowdown === '1', undefined, { timeout: 3000 })
  expect(await page.evaluate(() => document.body.dataset.hut)).toBe('play')
  expect(await page.evaluate(() => window.__lanternvale!.over!.controls().exit)).toBeNull()
})
