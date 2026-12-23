import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function start(page: Page, extra = ''): Promise<string[]> {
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
  await page.goto(`/?world=2&test=1${extra}`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  return errors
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

test('the level picker shows six stages and sixty-five levels', async ({ page }) => {
  const errors = await start(page, '&level=65')
  await openGrownUps(page)
  await expect(page.locator('details.level-stage')).toHaveCount(6)
  await expect(page.locator('details.level-stage[data-min="56"]')).toHaveAttribute('open', '')
  await page.locator('#level-65').scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Level 65', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

for (const level of [1, 15, 25, 35, 65]) {
  test(`level ${level} plays on the overworld`, async ({ page }) => {
    const errors = await start(page, `&level=${level}`)
    await expect(page.locator('body')).toHaveAttribute('data-level', String(level))
    if (level >= 2) {
      const prompt = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
      expect(prompt?.text?.length ?? 0).toBeGreaterThan(0)
    }
    expect(errors).toEqual([])
  })
}
