import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function openLevel(page: Page, level: number): Promise<void> {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.resolve()
  })
  await page.goto(`/?level=${level}&nocap=1&test=1`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(400)
}

for (const level of [5, 6, 7, 8]) {
  test(`level ${level} opens on the phonics island`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
    await openLevel(page, level)
    await expect(page.locator('#over')).toBeVisible()
    const shown = await page.evaluate(() => document.body.dataset.level)
    expect(shown).toBe(String(level))
    const place = await page.evaluate(() => {
      const state = window.__lanternvale?.over?.state()
      return state ? { x: state.x, y: state.y } : null
    })
    expect(place).toBeTruthy()
    expect((place?.y ?? 0) > 28).toBe(true)
  })
}
