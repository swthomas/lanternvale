import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function boot(page: Page): Promise<string[]> {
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
  await page.goto('/?world=2&test=1&level=20')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  return errors
}

async function finishEncounter(page: Page): Promise<void> {
  for (let round = 0; round < 3; round++) {
    const answer = await page.evaluate(() => window.__lanternvale!.over!.encounterNeed()?.answer ?? '')
    const spot = await page.evaluate((wanted) => window.__lanternvale!.over!.sideSpots().find((item) => item.id === wanted), answer)
    if (!spot) {
      await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
      break
    }
    await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
    await page.waitForTimeout(800)
  }
  await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
  await page.waitForFunction(() => document.body.dataset.hut === 'reward')
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (!exit) throw new Error('no exit')
  await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await page.waitForFunction(() => document.body.dataset.mode === 'explore' && !document.body.dataset.encounter)
}

test('sail to Pinecrest, repair the bridge, open the chest, and sail home', async ({ page }) => {
  const errors = await boot(page)
  const dock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'sail'))
  if (!dock) throw new Error('no dock')
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 1.1, y), dock)
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'pinecrest', null, { timeout: 8000 })
  await page.evaluate(() => window.__lanternvale!.over!.teleport(28.3, 20.2))
  await page.waitForFunction(() => document.body.dataset.encounter === 'bridge', null, { timeout: 4000 })
  await finishEncounter(page)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(37.4, 20.2))
  const across = await page.evaluate(() => window.__lanternvale!.over!.state())
  expect(across.x).toBeGreaterThan(36)
  const chest = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'chest'))
  if (!chest) throw new Error('no chest')
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y + 0.7), chest)
  await page.waitForFunction(() => document.body.dataset.encounter === 'chest', null, { timeout: 4000 })
  await finishEncounter(page)
  await page.waitForFunction(() => !document.body.dataset.encounter && document.body.dataset.mode === 'explore')
  const sailed = await page.evaluate(() => window.__lanternvale!.over!.sail())
  if (!sailed) throw new Error('sail home did not start')
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'lanternvale', null, { timeout: 8000 })
  expect(errors).toEqual([])
})
