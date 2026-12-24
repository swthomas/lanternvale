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

async function holdGrownUps(page: Page): Promise<void> {
  const grown = page.locator('#grownups')
  const box = await grown.boundingBox()
  expect(box).toBeTruthy()
  if (!box) return
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1800)
  await page.mouse.up()
  await expect(page.locator('#parent')).toBeVisible()
}

test('mobile portrait Outpost hides Grown-ups so the shop title stays clear', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page, '&level=5')
  const shop = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'outpost'))
  expect(shop).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), shop!)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction(() => document.body.dataset.shop === 'open', undefined, { timeout: 8000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await expect(page.locator('#grownups')).toBeHidden()
  await page.screenshot({ path: `${SHOTS}/scout_shop_portrait.png` })
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.body.dataset.shop !== 'open')
  await expect(page.locator('#grownups')).toBeVisible()
  await expect(page.locator('#grownups')).toContainText('Hold 2s')
})

test('equipped straw hat covers the default safari hat', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=5')
  await page.evaluate(() => window.__lanternvale!.over!.grantCoins(20))
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'outpost'))
  expect(door).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door!)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction(() => document.body.dataset.shop === 'open', undefined, { timeout: 8000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await page.waitForFunction(() => window.__lanternvale!.over!.sideSpots().some((item) => item.id === 'straw'))
  const straw = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'straw'))
  expect(straw).toBeTruthy()
  await page.mouse.click(straw!.x + straw!.w / 2, straw!.y + straw!.h / 2)
  expect(await page.evaluate(() => window.__lanternvale!.over!.wardrobe()?.equippedHat)).toBe('straw')
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  expect(exit).toBeTruthy()
  await page.mouse.click(exit!.x + exit!.w / 2, exit!.y + exit!.h / 2)
  await page.waitForFunction(() => document.body.dataset.shop !== 'open')
  await page.evaluate(() => window.__lanternvale!.over!.teleport(47.2, 31.5))
  await page.locator('#over').click({ position: { x: 20, y: 20 } })
  await page.keyboard.down('ArrowDown')
  await page.waitForTimeout(220)
  await page.keyboard.up('ArrowDown')
  await page.waitForFunction(() => window.__lanternvale!.over!.state()?.facing === 'down')
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${SHOTS}/scout_hat_overworld.png` })
})

test('rapid Finish taps and round changes never leave balloon pop stuck', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=4')
  await page.evaluate(() => window.__lanternvale!.over!.beginPopRound())
  await page.waitForFunction(() => document.body.dataset.pop === 'play')
  await page.waitForFunction(() => (window.__lanternvale!.over!.popSpots().balloons.length ?? 0) > 0)
  const first = await page.evaluate(() => window.__lanternvale!.over!.popNeed())
  expect(first?.need).toBeGreaterThan(0)
  const spots = await page.evaluate(() => window.__lanternvale!.over!.popSpots())
  expect(spots.finish).toBeTruthy()
  for (let i = 0; i < first!.need; i++) {
    const balloon = spots.balloons[i]!
    await page.mouse.click(balloon.x, balloon.y)
  }
  for (let tap = 0; tap < 6; tap++) {
    await page.mouse.click(spots.finish!.x + spots.finish!.w / 2, spots.finish!.y + spots.finish!.h / 2)
  }
  await page.waitForFunction(() => document.body.dataset.pop !== 'play', undefined, { timeout: 4000 })
  await page.waitForTimeout(350)
  const prompt = await page.evaluate(() => document.body.dataset.prompt ?? '')
  expect(prompt === 'How many?' || prompt.startsWith('Pop ')).toBeTruthy()
  if (prompt.startsWith('Pop ')) {
    await page.evaluate(() => window.__lanternvale!.over!.beginPopRound())
    await page.waitForFunction(() => document.body.dataset.pop === 'play')
  }
  await page.screenshot({ path: `${SHOTS}/scout_pop_after_finish.png` })
  if ((await page.evaluate(() => document.body.dataset.pop)) === 'play') {
    const next = await page.evaluate(() => window.__lanternvale!.over!.popNeed())
    expect(next?.done).toBe(false)
    expect(next?.popped).toBe(0)
    const again = await page.evaluate(() => window.__lanternvale!.over!.popSpots())
    for (let i = 0; i < next!.need; i++) await page.mouse.click(again.balloons[i]!.x, again.balloons[i]!.y)
    await page.mouse.click(again.finish!.x + again.finish!.w / 2, again.finish!.y + again.finish!.h / 2)
    await page.mouse.click(again.finish!.x + again.finish!.w / 2, again.finish!.y + again.finish!.h / 2)
    await page.waitForFunction(() => document.body.dataset.pop !== 'play', undefined, { timeout: 4000 })
  }
  expect(await page.evaluate(() => window.__lanternvale!.over!.popNeed())).toBeNull()
})

test('Grown-ups modal scrolls on mobile landscape and hides timer resets', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=1')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(200)
  await expect(page.locator('#grownups')).toContainText('Hold 2s')
  await holdGrownUps(page)
  await expect(page.locator('#reset-today')).toBeHidden()
  await expect(page.locator('#play-again')).toBeHidden()
  const close = page.locator('#parent-close')
  await close.scrollIntoViewIfNeeded()
  await expect(close).toBeVisible()
  const box = await close.boundingBox()
  expect(box).toBeTruthy()
  expect(box!.y + box!.height).toBeLessThanOrEqual(390)
  await page.screenshot({ path: `${SHOTS}/scout_grownups_landscape.png` })
  await page.locator('details.level-stage[data-max="65"] summary').click()
  await page.locator('#level-65').scrollIntoViewIfNeeded()
  await expect(page.locator('#level-65')).toBeVisible()
})
