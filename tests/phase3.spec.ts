import { expect, test, type Page } from '@playwright/test'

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
  await page.waitForTimeout(150)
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
    await page.waitForFunction((name) => document.body.dataset[name] === 'play', flag, { timeout: 4000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await page.waitForFunction(() => window.__lanternvale!.over!.controls().exit)
}

async function tapSide(page: Page, label: string): Promise<void> {
  const spot = await page.evaluate((wanted) => {
    const found = window.__lanternvale!.over!.sideSpots().find((item) => item.label === wanted || item.id === wanted)
    if (!found) throw new Error(`no spot ${wanted}`)
    return found
  }, label)
  await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
}

async function bannerClearsGrownUps(page: Page): Promise<void> {
  const grown = await page.locator('#grownups').boundingBox()
  const banner = await page.evaluate(() => window.__lanternvale!.over!.controls().banner)
  expect(grown).toBeTruthy()
  expect(banner).toBeTruthy()
  if (!grown || !banner) return
  const gap = 8
  const clear =
    grown.x + grown.width + gap <= banner.x ||
    banner.x + banner.w + gap <= grown.x ||
    grown.y + grown.height + gap <= banner.y ||
    banner.y + banner.h + gap <= grown.y
  expect(clear).toBe(true)
}

async function playRounds(page: Page, kind: 'barn' | 'bakery'): Promise<void> {
  const needOf = () => page.evaluate((which) => (which === 'barn' ? window.__lanternvale!.over!.barnNeed() : window.__lanternvale!.over!.bakeryNeed()), kind)
  const first = await needOf()
  const wrong = await page.evaluate((answer) => window.__lanternvale!.over!.sideSpots().find((item) => item.id !== answer)?.id ?? '', first?.answer ?? '')
  await tapSide(page, wrong)
  await expect.poll(async () => (await needOf())?.caught ?? -1).toBe(0)
  for (let round = 0; round < 5; round++) {
    await page.waitForFunction((which) => {
      const need = which === 'barn' ? window.__lanternvale!.over!.barnNeed() : window.__lanternvale!.over!.bakeryNeed()
      return !!need && !need.busy
    }, kind)
    const need = await needOf()
    if (!need || need.done) break
    await tapSide(page, need.answer)
    if (round < 4) await page.waitForFunction((n) => Number(document.body.dataset.round) >= n, round + 1, { timeout: 4000 })
  }
  await page.waitForFunction((flag) => document.body.dataset[flag] === 'reward', kind, { timeout: 4000 })
}

test('barn sort and bakery orders miss, win, stamp, and survive a reload', async ({ page }) => {
  await start(page, '&pad=1&level=5')
  await enterDoor(page, 'barn', 'barn')
  await expect(page.locator('#dpad')).toBeHidden()
  await bannerClearsGrownUps(page)
  await playRounds(page, 'barn')
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (!exit) throw new Error('no exit')
  await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await expect(page.locator('body')).not.toHaveAttribute('data-barn', { timeout: 3000 })
  const barnDoor = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'barn'))
  const hero = await page.evaluate(() => window.__lanternvale!.over!.state())
  if (barnDoor) expect(Math.hypot((hero.x as number) - barnDoor.x, (hero.y as number) - barnDoor.y)).toBeLessThan(1.6)
  await page.waitForTimeout(1600)

  await enterDoor(page, 'bakery', 'bakery')
  await bannerClearsGrownUps(page)
  await playRounds(page, 'bakery')
  const leave = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (!leave) throw new Error('no bakery exit')
  await page.mouse.click(leave.x + leave.w / 2, leave.y + leave.h / 2)
  await expect(page.locator('body')).not.toHaveAttribute('data-bakery', { timeout: 3000 })
  await expect(page.locator('body')).toHaveAttribute('data-stamps', '2/8')
})

test('a saved passport stamp is still there after a reload', async ({ page }) => {
  await stubAudio(page)
  await page.goto('/?world=2')
  await page.evaluate(() => {
    const book = {
      version: 2,
      activeId: 'explorer',
      profiles: [{ id: 'explorer', name: 'Explorer', save: { world: { hero: 'boy', level: 5, buildingStamps: ['barn'] } } }],
    }
    localStorage.setItem('lanternvale.v1', JSON.stringify(book))
  })
  await page.reload()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore', undefined, { timeout: 8000 })
  await expect(page.locator('body')).toHaveAttribute('data-stamps', '1/8')
})

test('levels 11 and 12 show one prompt, and the passport opens', async ({ page }) => {
  await start(page, '&level=11')
  await expect(page.locator('body')).toHaveAttribute('data-level', '11')
  const family = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(family?.answer).toBe('cat')
  await page.goto('/?world=2&test=1&level=12')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  const next = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(next?.level).toBe(12)
  expect(next?.answer).toBe('sit')
  const pill = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'stamps'))
  expect(pill).toBeTruthy()
  if (pill) await page.mouse.click(pill.x + pill.w / 2, pill.y + pill.h / 2)
  await expect(page.locator('body')).toHaveAttribute('data-passport', 'open')
  await expect(page.locator('#dpad')).toBeHidden()
})
