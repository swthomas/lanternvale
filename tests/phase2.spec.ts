import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true,
      get() {
        return (this as HTMLMediaElement & { __src?: string }).__src || ''
      },
      set(value: string) {
        ;(this as HTMLMediaElement & { __src?: string }).__src = String(value)
      },
    })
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

async function start(page: Page, extra = ''): Promise<void> {
  await stubAudio(page)
  await page.goto(`/?world=2&test=1${extra}`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(150)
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
  await page.waitForFunction(() => document.body.dataset.hut === 'play')
}

async function tapSide(page: Page, label: string): Promise<void> {
  const spot = await page.evaluate((wanted) => {
    const found = window.__lanternvale!.over!.sideSpots().find((item) => item.label === wanted)
    if (!found) throw new Error(`no spot ${wanted}`)
    return found
  }, label)
  await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2)
}

async function bannerClearsGrownUps(page: Page): Promise<void> {
  const grown = await page.locator('#grownups').boundingBox()
  const banner = await page.evaluate(() => window.__lanternvale!.over!.controls().banner)
  expect(grown).toBeTruthy()
  expect(banner).toBeTruthy()
  if (!grown || !banner) return
  const gap = 8
  const clear =
    grown.x + grown.width + gap <= banner.x ||
    banner.x + banner.w + gap <= grown.x ||
    grown.y + grown.height + gap <= banner.y ||
    banner.y + banner.h + gap <= grown.y
  expect(clear).toBe(true)
}

test('the lighthouse word builder misses, builds, and pays a star', async ({ page }) => {
  await start(page, '&pad=1&level=5')
  const pad = page.locator('#dpad')
  await enterDoor(page, 'lighthouse', 'builder')
  await expect(pad).toBeHidden()
  await bannerClearsGrownUps(page)
  const need = await page.evaluate(() => window.__lanternvale!.over!.builderNeed())
  expect(need?.word.length).toBe(3)
  const wrong = await page.evaluate((next) => window.__lanternvale!.over!.sideSpots().find((item) => item.label !== next)?.label ?? '', need?.next ?? '')
  await tapSide(page, wrong)
  await expect(page.locator('body')).toHaveAttribute('data-need', need?.next ?? '')
  for (let round = 0; round < 5; round++) {
    for (let step = 0; step < 3; step++) {
      const current = await page.evaluate(() => window.__lanternvale!.over!.builderNeed())
      if (!current || current.done) break
      await tapSide(page, current.next)
      await page.waitForTimeout(40)
    }
    if (round < 4) await page.waitForFunction((n) => document.body.dataset.round === String(n), round + 1, { timeout: 4000 })
  }
  await page.waitForFunction(() => document.body.dataset.builder === 'reward', undefined, { timeout: 4000 })
  const starsBefore = await page.evaluate(() => window.__lanternvale!.over!.state().stars as number)
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (!exit) throw new Error('no exit')
  await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await expect(page.locator('body')).not.toHaveAttribute('data-builder', { timeout: 3000 })
  await expect(pad).toBeVisible()
  const starsAfter = await page.evaluate(() => window.__lanternvale!.over!.state().stars as number)
  expect(starsAfter).toBe(starsBefore + 1)
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'lighthouse'))
  const hero = await page.evaluate(() => window.__lanternvale!.over!.state())
  expect(door).toBeTruthy()
  if (door) expect(Math.hypot((hero.x as number) - door.x, (hero.y as number) - door.y)).toBeLessThan(1.6)
})

test('the target range misses, hits, and follows a math level', async ({ page }) => {
  await start(page, '&pad=1&level=5')
  await enterDoor(page, 'targets', 'targets')
  await expect(page.locator('#dpad')).toBeHidden()
  await bannerClearsGrownUps(page)
  const first = await page.evaluate(() => window.__lanternvale!.over!.targetNeed())
  expect(first?.mode).toBe('sound')
  const wrong = await page.evaluate((label) => window.__lanternvale!.over!.sideSpots().find((item) => item.label !== label)?.label ?? '', first?.label ?? '')
  await tapSide(page, wrong)
  await page.waitForFunction(() => document.body.dataset.targetBusy === '1')
  await page.waitForFunction(() => document.body.dataset.targetBusy !== '1', undefined, { timeout: 4000 })
  await expect(page.locator('body')).toHaveAttribute('data-round', '0')
  for (let round = 0; round < 5; round++) {
    const need = await page.evaluate(() => window.__lanternvale!.over!.targetNeed())
    if (!need || need.done) break
    await page.waitForFunction(() => window.__lanternvale!.over!.targetNeed()?.busy === false)
    const current = await page.evaluate(() => window.__lanternvale!.over!.targetNeed())
    if (!current || current.done) break
    await tapSide(page, current.label)
    if (round < 4) {
      await page.waitForFunction((n) => (window.__lanternvale!.over!.targetNeed()?.caught ?? 0) >= n, round + 1, { timeout: 5000 })
    }
  }
  await page.waitForFunction(() => document.body.dataset.targets === 'reward', undefined, { timeout: 4000 })
  const exit = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (!exit) throw new Error('no exit')
  await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2)
  await expect(page.locator('body')).not.toHaveAttribute('data-targets', { timeout: 3000 })
  const door = await page.evaluate(() => window.__lanternvale!.over!.doors().find((item) => item.kind === 'targets'))
  const hero = await page.evaluate(() => window.__lanternvale!.over!.state())
  if (door) expect(Math.hypot((hero.x as number) - door.x, (hero.y as number) - door.y)).toBeLessThan(1.6)

  await openGrownUps(page)
  const mathStage = page.locator('details.level-stage[data-min="26"]')
  if ((await mathStage.getAttribute('open')) == null) await mathStage.locator('summary').click()
  await page.locator('#level-33').click()
  await page.waitForFunction(() => document.body.dataset.level === '33')
  const prompt = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(prompt?.level).toBe(33)
  expect(Number(prompt?.answer)).toBeGreaterThanOrEqual(1)
  await enterDoor(page, 'targets', 'targets')
  const math = await page.evaluate(() => window.__lanternvale!.over!.targetNeed())
  expect(math?.mode).toBe('math')
  expect(await page.evaluate(() => window.__lanternvale!.over!.controls().exit)).toBeNull()
  await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
  const leave = await page.evaluate(() => window.__lanternvale!.over!.controls().exit)
  if (leave) await page.mouse.click(leave.x + leave.w / 2, leave.y + leave.h / 2)
})

test('levels 9 and 10 stay on the profile after a reload', async ({ page }) => {
  await stubAudio(page)
  await page.goto('/?world=2')
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await openGrownUps(page)
  const firstStage = page.locator('details.level-stage[data-min="1"]')
  if ((await firstStage.getAttribute('open')) == null) await firstStage.locator('summary').click()
  await page.locator('#level-4').click()
  await page.waitForFunction(() => document.body.dataset.level === '4')
  const nine = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(nine?.answer).toBe('1')
  await openGrownUps(page)
  const mathStage = page.locator('details.level-stage[data-min="26"]')
  if ((await mathStage.getAttribute('open')) == null) await mathStage.locator('summary').click()
  await page.locator('#level-26').click()
  await page.waitForFunction(() => document.body.dataset.level === '26')
  const ten = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(ten?.level).toBe(26)
  expect(ten?.answer).toBe('at')
  await page.waitForTimeout(300)
  await page.reload()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore', undefined, { timeout: 8000 })
  await expect(page.locator('body')).toHaveAttribute('data-level', '26')
  const again = await page.evaluate(() => window.__lanternvale!.over!.laterPrompt())
  expect(again?.level).toBe(26)
})
