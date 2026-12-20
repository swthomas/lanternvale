import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function start(page: Page): Promise<void> {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function play() {
      window.setTimeout(() => this.dispatchEvent(new Event('ended')), 20)
      return Promise.resolve()
    }
  })
  await page.goto('/?world=2&test=1&level=5')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(150)
}

test('passport visit places the hero at the barn door', async ({ page }) => {
  const missing: string[] = []
  page.on('response', (res) => {
    if (res.status() === 404 && /barn-interior|bakery-interior|lighthouse-interior|range-interior/.test(res.url())) missing.push(res.url())
  })
  await start(page)
  const pill = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'stamps'))
  expect(pill).toBeTruthy()
  await page.mouse.click(pill!.x + pill!.w / 2, pill!.y + pill!.h / 2)
  await expect(page.locator('body')).toHaveAttribute('data-passport', 'open')
  await page.waitForFunction(() => window.__lanternvale!.over!.sideSpots().some((item) => item.id === 'barn'))
  const visit = await page.evaluate(() => window.__lanternvale!.over!.sideSpots().find((item) => item.id === 'barn'))
  expect(visit).toBeTruthy()
  await page.mouse.click(visit!.x + visit!.w / 2, visit!.y + visit!.h / 2)
  await expect(page.locator('body')).not.toHaveAttribute('data-passport', 'open')
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'barn'))
  const hero = await page.evaluate(() => window.__lanternvale!.over!.state()) as { x: number; y: number }
  expect(door).toBeTruthy()
  expect(Math.hypot(hero.x - door!.x, hero.y - door!.y)).toBeLessThan(1.6)
  expect(missing).toEqual([])
})
