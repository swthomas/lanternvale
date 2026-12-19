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

test('levels 13 to 16 render their prompts', async ({ page }) => {
  await start(page, '&level=13')
  await expect(page.locator('body')).toHaveAttribute('data-level', '13')
  await page.goto('/?world=2&test=1&level=14')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  const blend = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(blend?.level).toBe(14)
  expect(blend?.answer).toBe('st')
  await page.goto('/?world=2&test=1&level=15')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  const teen = await page.evaluate(() => window.__lanternvale!.over!.mathPrompt())
  expect(teen?.level).toBe(15)
  expect(teen?.answer).toBe('11')
  await page.goto('/?world=2&test=1&level=16')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  const sentence = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(sentence?.text).toBe('The red dog ran.')
})

test('grown-ups can turn the microphone on, and a missing mic stays calm', async ({ page }) => {
  await start(page, '&level=16')
  await expect(page.locator('#say-it')).toBeHidden()
  await openGrownUps(page)
  await expect(page.getByRole('button', { name: 'Level 16' })).toBeVisible()
  await page.locator('#mic-toggle').check()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('#say-it')).toBeVisible()
  await page.locator('#say-it').click()
  await expect(page.locator('#mic-note')).toHaveText('Mic off — tap to play!')
})
