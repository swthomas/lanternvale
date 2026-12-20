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
}

test('the blending bar stays hidden inside bakery orders', async ({ page }) => {
  await start(page, '&level=11')
  await expect(page.locator('#blend-bar')).toBeVisible()
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'bakery'))
  if (!door) throw new Error('no bakery door')
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door)
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(() => document.body.dataset.bakery === 'play', undefined, { timeout: 4000 })
  await page.keyboard.up('ArrowDown')
  await expect(page.locator('#blend-bar')).toBeHidden()
  const hear = await page.evaluate(() => window.__lanternvale!.over!.controls().hear)
  if (hear) await page.mouse.click(hear.x + hear.w / 2, hear.y + hear.h / 2)
  await page.waitForTimeout(200)
  await expect(page.locator('#blend-bar')).toBeHidden()
})
