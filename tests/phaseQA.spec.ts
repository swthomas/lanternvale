import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const SHOTS = '/cursor/stores/bc-a66954db-54df-5ee7-b20f-8acbee5084b8/artifacts'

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

async function start(page: Page, extra = ''): Promise<void> {
  await stubAudio(page)
  await page.goto(`/?world=2&test=1${extra}`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(250)
}

async function holdGrownUps(page: Page): Promise<void> {
  const grown = page.locator('#grownups')
  const box = await grown.boundingBox()
  expect(box).toBeTruthy()
  if (!box) return
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1750)
  await page.mouse.up()
  await expect(page.locator('#parent')).toBeVisible()
}

test('Grown-ups hides the overworld HUD and names the next letters', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=1')
  await holdGrownUps(page)
  await expect(page.locator('#letter-badge')).toBeHidden()
  await expect(page.locator('#purse')).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Session' })).toBeVisible()
  await expect(page.locator('#practice-next')).toHaveText(/Practice Next: A, B, C, D, E/)
  await page.screenshot({ path: `${SHOTS}/qa_grownups_modal.png` })
  await page.keyboard.press('Escape')
  await expect(page.locator('#parent')).toBeHidden()
})

test('switching levels from a hut lands on the new overworld', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=2')
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'hut'))
  expect(door).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door!)
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(() => document.body.dataset.hut === 'play', undefined, { timeout: 5000 })
  await page.keyboard.up('ArrowDown')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => document.body.dataset.hut ?? '')).toBe('play')
  await holdGrownUps(page)
  await page.locator('#level-4').click()
  await page.waitForFunction(() => window.__lanternvale!.over!.state()?.level === 4)
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => document.body.dataset.hut ?? '')).not.toBe('play')
  expect(await page.evaluate(() => document.body.dataset.pop ?? '')).not.toBe('play')
  expect(await page.evaluate(() => window.__lanternvale!.over!.popNeed())).toBeNull()
  await expect(page.locator('#parent')).toBeHidden()
  await page.screenshot({ path: `${SHOTS}/qa_level_switch_overworld.png` })
})

test('Escape closes the outpost and a short purse asks for more coins', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=2')
  const shop = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'outpost'))
  expect(shop).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), shop!)
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(() => document.body.dataset.shop === 'open', undefined, { timeout: 5000 })
  await page.keyboard.up('ArrowDown')
  await page.screenshot({ path: `${SHOTS}/qa_outpost_shop.png` })
  const canvas = page.locator('#over')
  const box = await canvas.boundingBox()
  expect(box).toBeTruthy()
  if (box) await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.28)
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${SHOTS}/qa_shop_need_coins.png` })
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.body.dataset.shop !== 'open')
})

test('a popped balloon stays popped, and reload stays on the overworld', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=4')
  expect(await page.evaluate(() => window.__lanternvale!.over!.popNeed())).toBeNull()
  await page.evaluate(() => window.__lanternvale!.over!.beginPopRound())
  await page.waitForFunction(() => document.body.dataset.pop === 'play')
  await page.waitForFunction(() => (document.body.dataset.prompt ?? '').startsWith('Pop '))
  await page.waitForTimeout(200)
  const canvas = page.locator('#over')
  const box = await canvas.boundingBox()
  expect(box).toBeTruthy()
  if (box) {
    const x = box.x + box.width * 0.16
    const y = box.y + box.height * 0.32
    await page.mouse.click(x, y)
    await page.waitForTimeout(80)
    await page.mouse.click(x, y)
  }
  const pop = await page.evaluate(() => window.__lanternvale!.over!.popNeed())
  expect(pop?.popped).toBe(1)
  await page.screenshot({ path: `${SHOTS}/qa_balloon_pop.png` })
  await page.reload()
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => document.body.dataset.pop ?? '')).not.toBe('play')
  expect(await page.evaluate(() => window.__lanternvale!.over!.popNeed())).toBeNull()
})

test('west dock, gazebo, HUD counter, and letter J stay readable', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=1')
  await page.screenshot({ path: `${SHOTS}/qa_hud_counter.png` })
  for (const letter of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) {
    const cell = await page.evaluate((want) => window.__lanternvale!.over!.letters().find((item) => item.letter === want), letter)
    expect(cell).toBeTruthy()
    await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 0.5, y + 0.5), cell!)
    await page.waitForTimeout(280)
  }
  const letterJ = await page.evaluate(() => window.__lanternvale!.over!.letters().find((item) => item.letter === 'J'))
  expect(letterJ).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 0.5, y + 1.85), letterJ!)
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => window.__lanternvale!.over!.state()?.alphabet)).toBe(9)
  await page.screenshot({ path: `${SHOTS}/qa_letter_j_hud.png` })
  const dock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock'))
  expect(dock).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 4.6, y + 0.2), dock!)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${SHOTS}/qa_west_dock_shore.png` })
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 2.4, y), dock!)
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => document.body.dataset.sail ?? '')).not.toBe('1')
  await page.screenshot({ path: `${SHOTS}/qa_west_dock_after.png` })
  await page.evaluate(() => window.__lanternvale!.over!.teleport(47.2, 22.4))
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/qa_east_coast_after.png` })
  const gazebo = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'gazebo'))
  expect(gazebo).toBeTruthy()
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), gazebo!)
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(() => document.body.dataset.hut === 'play', undefined, { timeout: 5000 })
  await page.keyboard.up('ArrowDown')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOTS}/qa_gazebo_entry.png` })
})

test('Level 2 hut stars do not finish the quest, and clearing the overworld rounds does', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=2')
  await page.screenshot({ path: `${SHOTS}/qa_level2_overworld.png` })
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'hut'))
  expect(door).toBeTruthy()
  for (let run = 0; run < 2; run++) {
    await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door!)
    await page.keyboard.down('ArrowDown')
    await page.waitForFunction(() => document.body.dataset.hut === 'play', undefined, { timeout: 5000 })
    await page.keyboard.up('ArrowDown')
    await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
    await page.waitForTimeout(400)
    const leave = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
    if (leave) await page.mouse.click(leave.x + leave.w / 2, leave.y + leave.h / 2)
    await page.waitForFunction(() => !document.body.dataset.hut, undefined, { timeout: 5000 })
    await page.waitForTimeout(1600)
  }
  await expect(page.getByRole('heading', { name: 'Level complete!' })).toHaveCount(0)
  for (let step = 0; step < 6; step++) {
    const pickup = await page.evaluate(() => window.__lanternvale!.over!.activePickup())
    expect(pickup).toBeTruthy()
    await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 0.5, y + 0.5), pickup!)
    await page.waitForTimeout(400)
  }
  await expect(page.getByRole('heading', { name: 'Level complete!' })).toBeVisible({ timeout: 8000 })
  await page.screenshot({ path: `${SHOTS}/qa_level2_complete.png` })
})

test('Level 4 How many card stays at the top of the overworld', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page, '&level=4')
  await page.evaluate(() => window.__lanternvale!.over!.beginPopRound())
  await page.waitForFunction(() => document.body.dataset.pop === 'play')
  await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
  await page.waitForTimeout(1400)
  await page.waitForFunction(() => document.body.dataset.pop !== 'play')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOTS}/qa_level4_howmany.png` })
})
