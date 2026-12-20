import { expect, test, type Page } from '@playwright/test'
import { addProfile, emptyBook, exportSaveCode } from '../src/profiles.ts'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function play() {
      window.setTimeout(() => this.dispatchEvent(new Event('ended')), 20)
      return Promise.resolve()
    }
  })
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

test('a reload restores the saved hero, level, stars, and coins', async ({ page }) => {
  await stubAudio(page)
  const book = emptyBook()
  book.profiles[0]!.save.world.hero = 'girl'
  book.profiles[0]!.save.world.level = 5
  book.profiles[0]!.save.world.stars = 3
  book.profiles[0]!.save.world.purse = 6
  book.profiles[0]!.save.letters.correct = 4
  await page.goto('/?world=2')
  await page.evaluate((raw) => localStorage.setItem('lanternvale.v1', raw), JSON.stringify(book))
  await page.reload()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore', undefined, { timeout: 8000 })
  const state = await page.evaluate(() => window.__lanternvale!.over!.state() as { stars: number; purse: number })
  expect(state.stars).toBe(3)
  expect(state.purse).toBe(6)
  await openGrownUps(page)
  await expect(page.locator('#parent-status')).toContainText('Explorer: Level 5')
  await expect(page.locator('#parent-status')).toContainText('Stars 3')
  await expect(page.locator('#parent-status')).toContainText('Coins 6')
})

test('the title screen can switch child profiles', async ({ page }) => {
  await stubAudio(page)
  let book = emptyBook()
  book = addProfile(book, 'Sam')
  book.profiles[1]!.save.world.level = 5
  book.profiles[1]!.save.world.stars = 4
  book.activeId = book.profiles[0]!.id
  await page.goto('/?world=2')
  await page.evaluate((raw) => localStorage.setItem('lanternvale.v1', raw), JSON.stringify(book))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  await page.getByRole('button', { name: /Sam/ }).click()
  await expect(page.getByRole('button', { name: /Sam/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Play' }).click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await expect(page.locator('body')).toHaveAttribute('data-level', '5')
})

test('switching profiles keeps each child on their own save', async ({ page }) => {
  await stubAudio(page)
  let book = emptyBook()
  book.profiles[0]!.save.world.hero = 'boy'
  book.profiles[0]!.save.world.stars = 2
  book = addProfile(book, 'Sam')
  book.profiles[1]!.save.world.hero = 'girl'
  book.profiles[1]!.save.world.stars = 5
  book.activeId = book.profiles[0]!.id
  await page.goto('/?world=2')
  await page.evaluate((raw) => localStorage.setItem('lanternvale.v1', raw), JSON.stringify(book))
  await page.reload()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore', undefined, { timeout: 8000 })
  await openGrownUps(page)
  await page.getByRole('button', { name: 'Sam' }).click()
  await expect(page.locator('#parent-status')).toContainText('Sam: Level 1')
  await expect(page.locator('#parent-status')).toContainText('Stars 5')
  const stars = await page.evaluate(() => (window.__lanternvale!.over!.state() as { stars: number }).stars)
  expect(stars).toBe(5)
})

test('a save code imports and a bad code is refused', async ({ page }) => {
  await stubAudio(page)
  const book = emptyBook()
  book.profiles[0]!.save.world.hero = 'boy'
  book.profiles[0]!.save.world.stars = 4
  const code = exportSaveCode(book)
  await page.goto('/?world=2')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await openGrownUps(page)
  await page.locator('#save-code').fill('not a code')
  await page.getByRole('button', { name: 'Import code' }).click()
  await expect(page.locator('#save-note')).toContainText('not a Lanternvale save code')
  await page.locator('#save-code').fill(code)
  await page.getByRole('button', { name: 'Import code' }).click()
  await expect(page.locator('#save-note')).toContainText('imported')
  await expect(page.locator('#parent-status')).toContainText('Stars 4')
})

test('holding right off the east meadow bridge reaches the trail', async ({ page }) => {
  await stubAudio(page)
  await page.goto('/?world=2&test=1&level=5')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.evaluate(() => window.__lanternvale!.over!.teleport(53.8, 34.2))
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(900)
  await page.keyboard.up('ArrowRight')
  const right = await page.evaluate(() => window.__lanternvale!.over!.state() as { x: number; y: number })
  expect(right.x).toBeGreaterThan(54.6)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(53.8, 34.2))
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(900)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('ArrowUp')
  const diagonal = await page.evaluate(() => window.__lanternvale!.over!.state() as { x: number; y: number })
  expect(diagonal.y).toBeLessThan(33.4)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(50, 34.2))
  await page.keyboard.down('ArrowDown')
  await page.waitForTimeout(700)
  await page.keyboard.up('ArrowDown')
  const south = await page.evaluate(() => window.__lanternvale!.over!.state() as { y: number })
  expect(south.y).toBeLessThan(35.2)
})
