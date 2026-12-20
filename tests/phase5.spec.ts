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

test('levels 17 to 24 render their quest prompts', async ({ page }) => {
  const checks: [string, string][] = [
    ['17', 'cake'],
    ['18', '8 + 5 = ?'],
    ['19', 'cats'],
    ['20', '3 + ? = 8'],
    ['21', 'car'],
    ['22', 'rain'],
    ['23', '3 rows of 2 = ?'],
    ['24', 'The red boat can sail. Sam rode the boat home.'],
  ]
  for (const [level, text] of checks) {
    await start(page, `&level=${level}`)
    await expect(page.locator('body')).toHaveAttribute('data-level', level)
    const prompt = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
    expect(prompt?.text).toBe(text)
  }
})

test('grown-ups dashboard groups levels 1 to 24', async ({ page }) => {
  await start(page, '&level=18')
  await openGrownUps(page)
  await expect(page.locator('#mastery-strip')).toContainText('Level 18')
  await expect(page.getByRole('heading', { name: 'Foundations (L1–L8)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Fluent Reader & Math (L17–L24)' })).toBeVisible()
  await expect(page.locator('details.level-stage[data-min="17"]')).toHaveAttribute('open', '')
  await page.locator('#level-24').scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Level 24', exact: true })).toBeVisible()
  await page.locator('details.level-stage[data-min="1"] summary').click()
  await page.locator('#level-1').scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Level 1', exact: true })).toBeVisible()
})
