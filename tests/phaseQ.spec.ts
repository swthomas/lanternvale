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
  await page.goto('/?world=2&test=1&level=8')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  return errors
}

async function finishEncounter(page: Page): Promise<void> {
  for (let round = 0; round < 3; round++) {
    const answer = await page.evaluate(() => window.__lanternvale!.over!.encounterNeed()?.answer ?? '')
    const spot = await page.evaluate((wanted) => window.__lanternvale!.over!.sideSpots().find((item) => item.id === wanted), answer)
    if (!spot) throw new Error(`no choice ${answer}`)
    await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
    await page.waitForTimeout(800)
  }
  await page.waitForFunction(() => document.body.dataset.hut === 'reward')
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (!exit) throw new Error('no exit')
  await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await page.waitForFunction(() => document.body.dataset.mode === 'explore' && !document.body.dataset.encounter)
}

test('walk to the ranger lodge and the mountain campfire on Pinecrest', async ({ page }) => {
  const errors = await boot(page)
  const dock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'sail'))
  if (!dock) throw new Error('no dock')
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 1.1, y), dock)
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => window.__lanternvale!.over!.place() === 'pinecrest', null, { timeout: 8000 })
  const lodge = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'lodge'))
  const camp = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'campfire'))
  if (!lodge || !camp) throw new Error('missing ridge landmarks')
  const before = await page.evaluate(() => window.__lanternvale!.over!.wardrobe()?.purse ?? 0)
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), { x: lodge.x, y: lodge.y + 1.95 })
  await page.waitForFunction(() => document.body.dataset.encounter === 'lodge', null, { timeout: 4000 })
  await expect(page.locator('body')).toHaveAttribute('data-hut', 'play')
  await finishEncounter(page)
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), { x: camp.x, y: camp.y + 1.45 })
  await page.waitForFunction(() => document.body.dataset.encounter === 'campfire', null, { timeout: 4000 })
  await finishEncounter(page)
  const after = await page.evaluate(() => window.__lanternvale!.over!.wardrobe()?.purse ?? 0)
  expect(after).toBe(before + 7)
  expect(errors).toEqual([])
})
