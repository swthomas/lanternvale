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
  await page.waitForTimeout(200)
}

async function enterDoor(page: Page, kind: string, flag: string): Promise<void> {
  const door = await page.evaluate((wanted) => {
    const found = window.__lanternvale!.over!.doors().find((item) => item.kind === wanted)
    if (!found) throw new Error(`no ${wanted} door`)
    return found
  }, kind)
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction((name) => document.body.dataset[name] === 'play', flag, { timeout: 4000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await page.waitForFunction(() => window.__lanternvale!.over!.controls().hear)
}

function promptHides(prompt: string, letter: string): void {
  expect(prompt.length).toBeGreaterThan(0)
  expect(prompt).not.toMatch(new RegExp(`(?:^|\\b|Find |letter )${letter}(?:\\b|$)`, 'i'))
  expect(prompt.includes(`/${letter}/`)).toBe(false)
}

test('level 1 and level 16 keep find-a-letter targets off the HUD', async ({ page }) => {
  await start(page)
  await expect(page.locator('#letter-badge')).toBeVisible()
  await expect(page.locator('#letter-badge')).toHaveText('Listen')
  await expect(page.locator('#letter-badge')).not.toHaveText(/^[A-Z]$/)
  await expect(page.getByRole('button', { name: 'Hear again' })).toBeVisible()
  await page.getByRole('button', { name: 'Hear again' }).click()
  await expect(page.locator('#letter-badge')).toHaveText('Listen')

  await start(page, '&level=2')
  const early = await page.evaluate(() => ({
    prompt: document.body.dataset.prompt ?? '',
    answer: window.__lanternvale!.over!.laterPrompt()?.answer ?? '',
  }))
  expect(early.answer).toMatch(/^[A-Za-z]$/)
  expect(early.prompt).toBe('Listen and find the letter!')
  promptHides(early.prompt, early.answer)
  await page.getByRole('button', { name: 'Hear again' }).click()

  await start(page, '&level=16')
  const count = await page.evaluate(() => ({
    prompt: document.body.dataset.prompt ?? '',
    text: window.__lanternvale!.over!.laterPrompt()?.text ?? '',
  }))
  expect(count.text).toMatch(/Pop \d+ balloon(s)?!|How many\?/)
  expect(count.prompt).toBe(count.text)
})

test('hut and treehouse find-a-letter banners hide the target and Hear again stays', async ({ page }) => {
  await start(page, '&level=5')
  await enterDoor(page, 'hut', 'hut')
  const hut = await page.evaluate(() => ({
    prompt: document.body.dataset.prompt ?? '',
    letter: window.__lanternvale!.over!.hutNeed() ?? '',
    hear: window.__lanternvale!.over!.controls().hear,
  }))
  expect(hut.letter).toMatch(/^[A-Za-z]$/)
  expect(hut.prompt).toBe('Listen and find the letter!')
  promptHides(hut.prompt, hut.letter)
  expect(hut.hear).toBeTruthy()
  if (hut.hear) await page.mouse.click(hut.hear.x + hut.hear.w / 2, hut.hear.y + hut.hear.h / 2)
  await expect(page.locator('body')).toHaveAttribute('data-prompt', 'Listen and find the letter!')

  await start(page, '&level=5')
  await enterDoor(page, 'treehouse', 'reel')
  const reel = await page.evaluate(() => ({
    prompt: document.body.dataset.prompt ?? '',
    letter: document.body.dataset.need ?? '',
    hear: window.__lanternvale!.over!.controls().hear,
  }))
  expect(reel.letter.length).toBeGreaterThan(0)
  if (reel.letter.length === 1) {
    expect(reel.prompt === 'Listen and find the letter!' || reel.prompt === 'Listen for the sound').toBe(true)
    promptHides(reel.prompt, reel.letter)
  }
  expect(reel.hear).toBeTruthy()
  if (reel.hear) await page.mouse.click(reel.hear.x + reel.hear.w / 2, reel.hear.y + reel.hear.h / 2)
})
