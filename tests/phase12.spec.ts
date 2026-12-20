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

async function openGrownUps(page: Page): Promise<void> {
  const gate = page.getByRole('button', { name: 'Grown-ups' })
  const box = await gate.boundingBox()
  if (!box) throw new Error('no grown-ups button')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1800)
  await page.mouse.up()
  await expect(page.getByRole('heading', { name: 'Session' })).toBeVisible()
}

test('grown-ups can open the report card and a tricky-letter hut round', async ({ page }) => {
  await start(page)
  await openGrownUps(page)
  await expect(page.locator('#practice-next')).toContainText('All caught up')
  await page.getByRole('button', { name: 'View Report Card' }).click()
  await expect(page.getByRole('heading', { name: 'Progress Report' })).toBeVisible()
  await expect(page.locator('#report-lines')).toContainText('Island Passport')
  await page.locator('#report-close').click()
  await page.getByRole('button', { name: 'Practice Tricky Letters' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-hut', 'play')
  const prompt = await page.evaluate(() => window.__lanternvale!.over!.hutNeed())
  expect(['S', 'A', 'T', 'P', 'I']).toContain(prompt)
})

test('the celebration card covers the letter strip', async ({ page }) => {
  await start(page, '&celebrate=1')
  await expect(page.getByRole('heading', { name: 'Level complete!' })).toBeVisible()
  await expect(page.locator('#alphabet')).toBeHidden()
  await expect(page.locator('#complete .confetti.star').first()).toBeVisible()
})
