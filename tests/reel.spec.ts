import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true,
      get() {
        return (this as HTMLMediaElement & { __src?: string }).__src || ''
      },
      set(value: string) {
        ;(this as HTMLMediaElement & { __src?: string }).__src = String(value)
      },
    })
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

async function enterTreehouse(page: Page): Promise<void> {
  const door = await page.evaluate(() => {
    const found = window.__lanternvale!.over!.doors().find((item) => item.kind === 'treehouse')
    if (!found) throw new Error('no treehouse door')
    return found
  })
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction(() => document.body.dataset.reel === 'play', undefined, { timeout: 4000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await page.waitForFunction(() => document.body.dataset.hut === 'play')
}

async function tapLetter(page: Page, wanted: boolean): Promise<void> {
  const spot = await page.evaluate((right) => {
    const need = document.body.dataset.need ?? ''
    const floats = window.__lanternvale!.over!.reels()
    const found = floats.find((float) => (float.letter === need) === right)
    if (!found) throw new Error(right ? 'no matching float' : 'no other float')
    return found
  }, wanted)
  await page.mouse.click(spot.x, spot.y)
}

test('the treehouse reel can miss, catch, hear again, leave, and come back', async ({ page }) => {
  await start(page, '&pad=1')
  const pad = page.locator('#dpad')
  await expect(pad).toBeVisible()
  await enterTreehouse(page)
  await expect(pad).toBeHidden()
  await expect(page.locator('body')).toHaveAttribute('data-reel-mode', 'name')
  await expect(page.locator('body')).toHaveAttribute('data-hut', 'play')
  const before = await page.evaluate(() => ({
    need: document.body.dataset.need ?? '',
    count: window.__lanternvale!.over!.reels().length,
  }))
  expect(before.count).toBeGreaterThanOrEqual(4)
  expect(before.count).toBeLessThanOrEqual(5)
  await tapLetter(page, false)
  await page.waitForFunction(() => document.body.dataset.reelBusy === '1')
  await page.waitForFunction(() => document.body.dataset.reelBusy !== '1', undefined, { timeout: 4000 })
  await expect(page.locator('body')).toHaveAttribute('data-need', before.need)
  await expect(page.locator('body')).toHaveAttribute('data-reel', 'play')
  await expect(page.locator('body')).toHaveAttribute('data-round', '0')
  await tapLetter(page, true)
  await page.waitForFunction(() => document.body.dataset.round === '1' && document.body.dataset.reel === 'play', undefined, { timeout: 4000 })
  const hear = await page.evaluate(() => window.__lanternvale!.over!.controls().hear)
  expect(hear).toBeTruthy()
  if (hear) await page.mouse.click(hear.x + hear.w / 2, hear.y + hear.h / 2)
  await expect(page.locator('body')).toHaveAttribute('data-reel', 'play')
  expect(await page.evaluate(() => window.__lanternvale!.over!.controls().exit)).toBeNull()
  await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
  await page.waitForFunction(() => window.__lanternvale!.over!.controls().exit)
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  expect(exit).toBeTruthy()
  if (exit) await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await expect(page.locator('body')).not.toHaveAttribute('data-reel', { timeout: 3000 })
  await expect(page.locator('body')).not.toHaveAttribute('data-hut')
  await expect(pad).toBeVisible()
  await page.waitForTimeout(1600)
  await enterTreehouse(page)
  await expect(page.locator('body')).toHaveAttribute('data-round', '0')
  await expect(pad).toBeHidden()
})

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

test('the prompt banner stays clear of Grown-ups on an iPad and a desktop window', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await start(page, '&level=5')
  await enterTreehouse(page)
  await bannerClearsGrownUps(page)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(400)
  await bannerClearsGrownUps(page)
})

test('a finished reel shows the reward and adds a star', async ({ page }) => {
  await start(page, '&level=5')
  await enterTreehouse(page)
  await expect(page.locator('body')).toHaveAttribute('data-reel-mode', 'sound')
  const glyphs = await page.evaluate(() => document.body.dataset.floats ?? '')
  expect(glyphs).toBe(glyphs.toLowerCase())
  for (let round = 0; round < 5; round++) {
    await tapLetter(page, true)
    if (round < 4) await page.waitForFunction((n) => document.body.dataset.round === String(n), round + 1, { timeout: 4000 })
  }
  await page.waitForFunction(() => document.body.dataset.reel === 'reward', undefined, { timeout: 4000 })
  const starsBefore = await page.evaluate(() => window.__lanternvale!.over!.state().stars as number)
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (!exit) throw new Error('no exit')
  await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await expect(page.locator('body')).not.toHaveAttribute('data-reel', { timeout: 3000 })
  const starsAfter = await page.evaluate(() => window.__lanternvale!.over!.state().stars as number)
  expect(starsAfter).toBe(starsBefore + 1)
})
