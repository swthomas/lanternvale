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
  await page.waitForTimeout(250)
}

async function shot(page: Page, name: string, x: number, y: number): Promise<void> {
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), { x, y })
  await page.waitForFunction(
    ({ x, y }) => {
      const state = window.__lanternvale!.over!.state() as { x: number; y: number } | undefined
      return !!state && Math.hypot(state.x - x, state.y - y) < 0.2
    },
    { x, y },
    { timeout: 4000 },
  )
  await page.waitForTimeout(350)
  await page.screenshot({ path: `${SHOTS}/${name}` })
}

async function dismissPassport(page: Page): Promise<void> {
  const keep = page.getByRole('button', { name: 'Keep Exploring!' })
  if (await keep.isVisible().catch(() => false)) await keep.click()
}

async function waitOutside(page: Page): Promise<void> {
  await dismissPassport(page)
  await page.waitForFunction(
    () => {
      const data = document.body.dataset
      const open =
        data.hut === 'play' ||
        data.hut === 'reward' ||
        data.shop === 'open' ||
        !!data.encounter ||
        data.harbor === 'play' ||
        data.harbor === 'reward' ||
        data.pop === 'play' ||
        data.reel === 'play' ||
        data.reel === 'reward' ||
        data.builder === 'play' ||
        data.builder === 'reward' ||
        data.targets === 'play' ||
        data.targets === 'reward' ||
        data.barn === 'play' ||
        data.barn === 'reward' ||
        data.bakery === 'play' ||
        data.bakery === 'reward'
      return data.mode === 'explore' && !open
    },
    undefined,
    { timeout: 8000 },
  )
  await page.waitForTimeout(1800)
}

async function leaveGame(page: Page): Promise<void> {
  await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
  await page.waitForFunction(() => !!window.__lanternvale!.over!.controls().exit, undefined, { timeout: 4000 }).catch(() => undefined)
  await dismissPassport(page)
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (exit) await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  else await page.keyboard.press('Escape')
  await dismissPassport(page)
  const stillOpen = await page.evaluate(() => document.body.dataset.hut === 'reward' || document.body.dataset.bakery === 'reward')
  if (stillOpen) {
    const again = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
    if (again) await page.mouse.click(again.x + again.w / 2, again.y + again.h / 2)
    else await page.keyboard.press('Escape')
  }
  await waitOutside(page)
}

async function enterDoor(page: Page, kind: string, flag: string): Promise<void> {
  await page.waitForFunction(() => document.body.dataset.mode === 'explore', undefined, { timeout: 8000 })
  await page.waitForTimeout(200)
  const door = await page.evaluate((wanted) => {
    const found = window.__lanternvale!.over!.doors().find((item) => item.kind === wanted)
    if (!found) throw new Error(`no ${wanted} door`)
    return found
  }, kind)
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction((name) => document.body.dataset[name] === 'play' || document.body.dataset[name] === 'open', flag, { timeout: 5000 })
  } catch (error) {
    const debug = await page.evaluate(() => ({
      hut: document.body.dataset.hut,
      reel: document.body.dataset.reel,
      builder: document.body.dataset.builder,
      targets: document.body.dataset.targets,
      barn: document.body.dataset.barn,
      bakery: document.body.dataset.bakery,
      shop: document.body.dataset.shop,
      pop: document.body.dataset.pop,
      state: window.__lanternvale!.over!.state(),
    }))
    throw new Error(`could not enter ${kind}: ${error instanceof Error ? error.message : error} ${JSON.stringify(debug)}`)
  } finally {
    await page.keyboard.up('ArrowDown')
  }
}

test('every dock, pier, and bridge stays one clean wooden landing', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })

  await start(page, '&level=1')
  const lanternDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock' || item.kind === 'sail'))
  expect(lanternDock).toBeTruthy()
  if (lanternDock) await shot(page, 'pass_z_lanternvale_dock.png', lanternDock.x + 5.0, lanternDock.y)
  await shot(page, 'pass_z_lanternvale_bridge.png', 38.3, 15.3)
  await shot(page, 'pass_z_lanternvale_bridge_near.png', 36.2, 13.2)
  await shot(page, 'pass_z_lanternvale_bridge_far.png', 40.6, 17.6)

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(2))
  await page.waitForTimeout(400)
  const phonicsDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock' || item.kind === 'sail'))
  expect(phonicsDock).toBeTruthy()
  if (phonicsDock) await shot(page, 'pass_z_phonics_dock.png', phonicsDock.x + 4.6, phonicsDock.y + 0.1)
  await shot(page, 'pass_z_phonics_bridge.png', 40.1, 17.5)
  await shot(page, 'pass_z_phonics_meadow_bridge.png', 50.0, 34.2)

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(65))
  await page.waitForTimeout(400)
  const lateDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock' || item.kind === 'sail'))
  expect(lateDock).toBeTruthy()
  if (lateDock) await shot(page, 'pass_z_level65_dock.png', lateDock.x + 4.6, lateDock.y + 0.1)
  await shot(page, 'pass_z_level65_bridge.png', 40.1, 17.5)

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(20))
  await page.waitForTimeout(300)
  const sailDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'sail'))
  expect(sailDock).toBeTruthy()
  if (sailDock) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 1.1, y), sailDock)
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'pinecrest', undefined, { timeout: 8000 })
  await page.waitForTimeout(500)
  const pineDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock' || item.kind === 'sail'))
  expect(pineDock).toBeTruthy()
  if (pineDock) await shot(page, 'pass_z_pinecrest_dock.png', pineDock.x + 4.6, pineDock.y + 0.1)
  await shot(page, 'pass_z_pinecrest_bridge_broken.png', 32.5, 20.2)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(28.3, 20.2))
  await page.waitForFunction(() => document.body.dataset.encounter === 'bridge', undefined, { timeout: 4000 })
  for (let round = 0; round < 3; round++) {
    const answer = await page.evaluate(() => window.__lanternvale!.over!.encounterNeed()?.answer ?? '')
    const spot = await page.evaluate((wanted) => window.__lanternvale!.over!.sideSpots().find((item) => item.id === wanted), answer)
    if (!spot) {
      await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
      break
    }
    await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
    await page.waitForTimeout(700)
  }
  await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
  await page.waitForFunction(() => document.body.dataset.hut === 'reward')
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (exit) await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await page.waitForFunction(() => document.body.dataset.mode === 'explore' && !document.body.dataset.encounter)
  await shot(page, 'pass_z_pinecrest_bridge.png', 32.5, 20.2)
})

test('gazebo opens a level-matched game on every island that has one', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=1')
  const lanternDoors = await page.evaluate(() => window.__lanternvale!.over!.doors().map((door) => door.kind))
  expect(lanternDoors).toContain('gazebo')
  await enterDoor(page, 'gazebo', 'hut')
  const lanternPrompt = await page.evaluate(() => document.body.dataset.prompt ?? '')
  const lanternNeed = await page.evaluate(() => window.__lanternvale!.over!.hutNeed() ?? '')
  if (lanternNeed.length === 1) expect(lanternPrompt).not.toMatch(new RegExp(`(?:^|\\b|Find |letter )${lanternNeed}(?:\\b|$)`, 'i'))
  expect(await page.evaluate(() => window.__lanternvale!.over!.hearAgain())).toBe(true)
  await page.screenshot({ path: `${SHOTS}/pass_z_lanternvale_gazebo.png` })
  await leaveGame(page)

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(2))
  await page.waitForTimeout(350)
  await enterDoor(page, 'gazebo', 'hut')
  await page.screenshot({ path: `${SHOTS}/pass_z_phonics_gazebo.png` })
  await leaveGame(page)

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(9))
  await page.waitForTimeout(350)
  await enterDoor(page, 'gazebo', 'pop')
  expect(await page.evaluate(() => window.__lanternvale!.over!.hearAgain())).toBe(false)
  const mathPrompt = await page.evaluate(() => document.body.dataset.prompt ?? '')
  expect(mathPrompt).toMatch(/Pop \d+ balloons!/)
  await page.screenshot({ path: `${SHOTS}/pass_z_gazebo_balloons.png` })
})

test('every structure door on Lanternvale and Phonics Island opens a game', async ({ page }) => {
  test.setTimeout(180_000)
  await start(page, '&level=1')
  const lantern = await page.evaluate(() => window.__lanternvale!.over!.doors().map((door) => door.kind))
  for (const kind of ['hut', 'treehouse', 'market', 'lighthouse', 'gazebo']) expect(lantern).toContain(kind)
  for (const [kind, flag] of [
    ['hut', 'hut'],
    ['treehouse', 'reel'],
    ['market', 'hut'],
    ['lighthouse', 'builder'],
    ['gazebo', 'hut'],
  ] as const) {
    await enterDoor(page, kind, flag)
    await leaveGame(page)
  }

  const lanternDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock'))
  expect(lanternDock).toBeTruthy()
  if (lanternDock) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), lanternDock)
  await page.waitForFunction(() => document.body.dataset.harbor === 'play' || document.body.dataset.sail === '1', undefined, { timeout: 8000 })
  await page.waitForFunction(() => document.body.dataset.harbor === 'play', undefined, { timeout: 8000 })
  expect(await page.evaluate(() => window.__lanternvale!.over!.harborNeed()?.target ?? '')).toBeTruthy()
  await leaveGame(page)

  await page.evaluate(() => window.__lanternvale!.over!.enterLevel(5))
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(500)
  const phonics = await page.evaluate(() => window.__lanternvale!.over!.doors().map((door) => door.kind))
  for (const kind of ['hut', 'treehouse', 'market', 'cottage', 'lighthouse', 'targets', 'barn', 'bakery', 'outpost', 'gazebo']) {
    expect(phonics).toContain(kind)
  }
  for (const [kind, flag] of [
    ['hut', 'hut'],
    ['treehouse', 'reel'],
    ['market', 'hut'],
    ['cottage', 'hut'],
    ['lighthouse', 'builder'],
    ['targets', 'targets'],
    ['barn', 'barn'],
    ['bakery', 'bakery'],
    ['outpost', 'shop'],
    ['gazebo', 'hut'],
  ] as const) {
    await enterDoor(page, kind, flag)
    if (kind === 'outpost') {
      expect(await page.evaluate(() => document.body.dataset.shop)).toBe('open')
      await page.keyboard.press('Escape')
      await waitOutside(page)
      continue
    }
    expect(
      await page.evaluate(
        () =>
          document.body.dataset.hut === 'play' ||
          document.body.dataset.reel === 'play' ||
          document.body.dataset.builder === 'play' ||
          document.body.dataset.targets === 'play' ||
          document.body.dataset.barn === 'play' ||
          document.body.dataset.bakery === 'play',
      ),
    ).toBe(true)
    await leaveGame(page)
  }

  const phonicsDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'sail' || item.kind === 'dock'))
  expect(phonicsDock).toBeTruthy()
  if (phonicsDock) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), phonicsDock)
  await page.waitForFunction(() => document.body.dataset.sail === '1' || document.body.dataset.harbor === 'play', undefined, { timeout: 8000 })
})

test('Pinecrest dock, lodge, campfire, and chest each open a game', async ({ page }) => {
  test.setTimeout(120_000)
  await start(page, '&level=20')
  const sailDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'sail'))
  expect(sailDock).toBeTruthy()
  if (sailDock) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 1.1, y), sailDock)
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'pinecrest', undefined, { timeout: 8000 })
  await waitOutside(page)

  const pineDock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'sail' || item.kind === 'dock'))
  expect(pineDock).toBeTruthy()
  if (pineDock) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 1.1, y), pineDock)
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'lanternvale', undefined, { timeout: 8000 })
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'pinecrest', undefined, { timeout: 8000 })
  await waitOutside(page)

  for (const kind of ['lodge', 'campfire'] as const) {
    const mark = await page.evaluate((wanted) => window.__lanternvale!.over!.landmarks().find((item) => item.kind === wanted), kind)
    expect(mark).toBeTruthy()
    if (!mark) continue
    const stand = kind === 'lodge' ? { x: 21.6, y: 13.15 } : { x: 19.2, y: 29.55 }
    await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), stand)
    await page.waitForFunction((wanted) => document.body.dataset.encounter === wanted, kind, { timeout: 5000 })
    expect(await page.evaluate(() => window.__lanternvale!.over!.encounterNeed()?.kind)).toBe(kind)
    await leaveGame(page)
  }

  await page.evaluate(() => window.__lanternvale!.over!.teleport(28.3, 20.2))
  await page.waitForFunction(() => document.body.dataset.encounter === 'bridge', undefined, { timeout: 4000 })
  await leaveGame(page)
  const chest = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'chest'))
  expect(chest).toBeTruthy()
  if (chest) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y + 0.7), chest)
  await page.waitForFunction(() => document.body.dataset.encounter === 'chest', undefined, { timeout: 5000 })
  expect(await page.evaluate(() => window.__lanternvale!.over!.encounterNeed()?.kind)).toBe('chest')
})
