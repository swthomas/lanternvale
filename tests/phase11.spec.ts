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

test('a word level sounds out each grapheme and then blends', async ({ page }) => {
  await start(page, '&level=26')
  await expect(page.locator('#blend-bar')).toBeVisible()
  await expect(page.locator('#blend-bar span').first()).toBeVisible()
  await expect(page.locator('body')).toHaveAttribute('data-blend', /sound|sweep/)
  await page.getByRole('button', { name: 'Hear again' }).click()
  await expect(page.locator('#blend-bar span.hot')).toBeVisible()
})

test('the celebration card can open from the test hook', async ({ page }) => {
  await start(page, '&celebrate=1')
  await expect(page.getByRole('heading', { name: 'Level complete!' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next Level!' })).toBeVisible()
  await page.goto('/?world=2&test=1&celebrate=passport')
  await page.locator('#hero-boy').click()
  await expect(page.getByRole('heading', { name: 'All 8 stamps!' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Keep Exploring!' })).toBeVisible()
})
