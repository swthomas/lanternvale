import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function start(page: Page): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (res) => {
    if (res.status() === 404) errors.push(res.url())
  })
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function play() {
      window.setTimeout(() => this.dispatchEvent(new Event('ended')), 20)
      return Promise.resolve()
    }
  })
  await page.goto('/?world=2&test=1&level=5')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  return errors
}

async function openPassport(page: Page): Promise<void> {
  const spot = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'stamps'))
  if (!spot) throw new Error('no passport button')
  await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
  await expect(page.locator('body')).toHaveAttribute('data-passport', 'open')
  await page.waitForTimeout(200)
}

test('daily adventure launches from Go and pays ten coins once', async ({ page }) => {
  const errors = await start(page)
  await openPassport(page)
  const go = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id.startsWith('daily:')))
  if (!go) throw new Error('no daily go button')
  await page.mouse.click(go.x + go.w / 2, go.y + go.h / 2)
  await page.waitForFunction(() => document.body.dataset.hut === 'play' || document.body.dataset.passport !== 'open')
  const before = await page.evaluate(() => window.__lanternvale!.over!.daily())
  if (!before) throw new Error('no daily quest')
  for (const step of before.steps) {
    await page.evaluate((activity) => window.__lanternvale!.over!.noteDaily(activity), step.go === 'practice' ? 'practice' : step.go)
  }
  const after = await page.evaluate(() => window.__lanternvale!.over!.daily())
  expect(after?.done.length).toBe(3)
  expect(after?.claimed).toBe(true)
  expect(after?.purse).toBe((before.purse ?? 0) + 10)
  await page.evaluate(() => window.__lanternvale!.over!.noteDaily('practice'))
  const again = await page.evaluate(() => window.__lanternvale!.over!.daily())
  expect(again?.purse).toBe(after?.purse)
  expect(errors).toEqual([])
})
