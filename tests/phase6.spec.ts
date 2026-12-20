import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function start(page: Page, extra = ''): Promise<void> {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function play() {
      window.setTimeout(() => this.dispatchEvent(new Event('ended')), 20)
      return Promise.resolve()
    }
  })
  await page.goto(`/?world=2&test=1${extra}`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(150)
}

test('the outpost shop sells a hat and a companion that follows', async ({ page }) => {
  await start(page, '&level=5')
  await page.evaluate(() => window.__lanternvale!.over!.grantCoins(20))
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'outpost'))
  expect(door).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door!)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction(() => document.body.dataset.shop === 'open', undefined, { timeout: 8_000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await page.waitForFunction(() => window.__lanternvale!.over!.sideSpots().some((item) => item.id === 'straw'))
  await expect(page.locator('#dpad')).toBeHidden()
  const straw = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'straw'))
  const puppy = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'puppy'))
  expect(straw && puppy).toBeTruthy()
  await page.mouse.click(straw!.x + straw!.w / 2, straw!.y + straw!.h / 2)
  await page.mouse.click(puppy!.x + puppy!.w / 2, puppy!.y + puppy!.h / 2)
  const worn = await page.evaluate(() => window.__lanternvale!.over!.wardrobe())
  expect(worn?.equippedHat).toBe('straw')
  expect(worn?.equippedCompanion).toBe('puppy')
  expect(worn?.purse).toBe(5)
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  expect(exit).toBeTruthy()
  await page.mouse.click(exit!.x + exit!.w / 2, exit!.y + exit!.h / 2)
  await page.waitForFunction(() => document.body.dataset.shop !== 'open')
  await page.evaluate(() => window.__lanternvale!.over!.teleport(47.2, 31.5))
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(500)
  await page.keyboard.up('ArrowRight')
  const state = await page.evaluate(() => window.__lanternvale!.over!.state()) as { x: number; y: number; mateX: number; mateY: number; companion: string }
  expect(state.companion).toBe('puppy')
  expect(Math.hypot(state.mateX - state.x, state.mateY - state.y)).toBeLessThan(1.6)
})
