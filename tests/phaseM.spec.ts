import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function enter(page: Page, level: number, kind: string, flag: string): Promise<string[]> {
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
  await page.goto(`/?world=2&test=1&level=${level}`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  const door = await page.evaluate((wanted) => window.__lanternvale!.over!.doors().find((item) => item.kind === wanted), kind)
  if (!door) throw new Error(`no ${kind}`)
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door)
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction((name) => document.body.dataset[name] === 'play', flag, { timeout: 4000 })
  await page.keyboard.up('ArrowDown')
  return errors
}

for (const level of [1, 20]) {
  test(`scaled buildings open at level ${level}`, async ({ page }) => {
    const errors = await enter(page, level, 'treehouse', 'reel')
    await expect(page.locator('body')).toHaveAttribute('data-reel', 'play')
    expect(errors).toEqual([])
  })
}
