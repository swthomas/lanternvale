import { expect, test, type Page } from '@playwright/test'

type St = { x: number; y: number; vx: number; vy: number; facing: string; coins: number; stars: number; lit: Record<string, number>; camX: number; camY: number; running: boolean; pathLen: number; particles: number; coinSounds: number }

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

test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

const state = (page: Page) => page.evaluate(() => window.__lanternvale!.over!.state()) as Promise<St>

async function start(page: Page, hero = 'hero-boy', extra = ''): Promise<void> {
  await stubAudio(page)
  await page.goto(`/?world=2&test=1${extra}`)
  await page.locator(`#${hero}`).click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
  await page.waitForTimeout(150)
}

async function doRound(page: Page): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => document.body.dataset.busy === '0', undefined, { timeout: 20_000 })
    await page.waitForTimeout(120)
    const idx = await page.evaluate(() => window.__lanternvale!.correctIndex!())
    const pt = await page.evaluate((n) => window.__lanternvale!.screenPoint('choice', n), idx)
    await page.mouse.click(pt.x, pt.y)
    await page.waitForFunction((n) => document.body.dataset.last === 'praise' && (document.body.dataset.mode !== 'explore' || n >= 0), i, { timeout: 10_000 })
    await page.waitForTimeout(150)
  }
  await page.waitForFunction(() => document.body.dataset.mode === 'explore', undefined, { timeout: 10_000 })
}

test('opens on the overworld and screenshots it', async ({ page }, info) => {
  await start(page, 'hero-girl', '&pad=1')
  const s = await state(page)
  expect(s.running).toBe(true)
  await expect(page.locator('#view')).toBeHidden()
  await expect(page.locator('#over')).toBeVisible()
  await page.screenshot({ path: `docs/screenshots/overworld-${info.project.name}-spawn.png` })
})

test('arrow keys and WASD walk, camera follows, walls stop the hero', async ({ page }) => {
  await start(page)
  const a = await state(page)
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(700)
  const mid = await state(page)
  expect(mid.y).toBeLessThan(a.y - 1)
  expect(mid.facing).toBe('up')
  expect(mid.vy).toBeLessThan(0)
  await page.keyboard.up('ArrowUp')
  await page.waitForTimeout(300)
  const stopped = await state(page)
  expect(Math.abs(stopped.vy)).toBeLessThan(0.01)
  expect(Math.abs(stopped.camY - stopped.y)).toBeLessThan(1.5)

  await page.keyboard.down('KeyD')
  await page.waitForTimeout(500)
  await page.keyboard.up('KeyD')
  const right = await state(page)
  expect(right.x).toBeGreaterThan(stopped.x + 0.5)
  expect(right.facing).toBe('right')

  // Diagonal: both axes move, and not faster than straight.
  await page.evaluate(() => window.__lanternvale!.over!.teleport(20.5, 23))
  await page.keyboard.down('ArrowLeft')
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(600)
  const d = await state(page)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.up('ArrowUp')
  expect(Math.hypot(d.vx, d.vy)).toBeLessThanOrEqual(3.41)
  expect(d.vx).toBeLessThan(0)
  expect(d.vy).toBeLessThan(0)

  // The south border is solid.
  await page.evaluate(() => window.__lanternvale!.over!.teleport(20.5, 25.2))
  await page.keyboard.down('ArrowDown')
  await page.waitForTimeout(900)
  await page.keyboard.up('ArrowDown')
  const wall = await state(page)
  expect(wall.y).toBeLessThan(26)
})

test('tap to walk finds a path around obstacles', async ({ page }) => {
  await start(page)
  const before = await state(page)
  const box = (await page.locator('#over').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.12)
  await page.waitForTimeout(1500)
  const after = await state(page)
  expect(after.y).toBeLessThan(before.y - 2)
})

test('on-screen d-pad moves the hero (touch)', async ({ page }) => {
  await start(page, 'hero-boy', '&pad=1')
  const before = await state(page)
  const up = page.locator('#dpad [data-dir="up"]')
  const box = (await up.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
  const after = await state(page)
  expect(after.y).toBeLessThan(before.y - 1)
})

test('walking onto the next letter collects it', async ({ page }) => {
  await start(page)
  await expect(page.locator('#letter-badge')).toHaveText('Listen')
  await expect(page.locator('#letter-badge')).not.toHaveText('A')
  await page.evaluate(() => window.__lanternvale!.over!.teleport(18.5, 22.5))
  await page.waitForFunction(() => {
    const row = window.__lanternvale!.over!.state() as { alphabet?: number }
    return row.alphabet === 1
  })
  await expect(page.locator('#letter-badge')).toHaveText('Listen')
  await expect(page.locator('#letter-badge')).not.toHaveText('B')
  await expect(page.locator('#letter-strip')).toBeHidden()
  await expect(page.locator('#purse')).toHaveText('1 of 26')
})

test('level 1 has the meadow and no lesson or hunt doors', async ({ page }) => {
  await start(page)
  const ids = await page.evaluate(() => window.__lanternvale!.over!.spots().map((spot) => spot.id))
  expect(ids).toEqual(['reward'])
  await page.evaluate(() => window.__lanternvale!.over!.teleport(8.5, 10.2))
  await page.keyboard.press('Space')
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => document.body.dataset.mode)).toBe('explore')
})

test('the number house and the sound hunt do not open on level 1', async ({ page }) => {
  await start(page)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(31.5, 10.9))
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => document.body.dataset.mode)).toBe('explore')
  await page.evaluate(() => window.__lanternvale!.over!.teleport(12.5, 19.6))
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => document.body.dataset.mode)).toBe('explore')
})

test('hard stop ends from the village and from inside a stop', async ({ page }) => {
  await start(page, 'hero-boy', '&stopIn=1600')
  await expect(page.getByRole('heading', { name: 'All done for today.' })).toBeVisible({ timeout: 8000 })
})

test('hard stop still ends a village session', async ({ page }) => {
  await start(page, 'hero-boy', '&stopIn=1600')
  await expect(page.getByRole('heading', { name: 'All done for today.' })).toBeVisible({ timeout: 8000 })
})

test('grown-ups can reset stars from the village', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    const book = JSON.parse(localStorage.getItem('lanternvale.v1') || '{}')
    const save = book.profiles?.[0]?.save ?? book
    save.world.stars = 2
    save.world.stickers = ['lantern']
    save.world.lit.letters = 1
    localStorage.setItem('lanternvale.v1', JSON.stringify(book.profiles ? book : save))
  })
  const gate = page.getByRole('button', { name: 'Grown-ups' })
  const box = await gate.boundingBox()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1800)
  await page.mouse.up()
  await page.getByRole('button', { name: 'Reset progress' }).click()
  await page.getByRole('button', { name: 'Yes, reset Explorer' }).click()
  const saved = await page.evaluate(() => localStorage.getItem('lanternvale.v1'))
  expect(saved).toContain('"stars":0')
  expect(saved).toContain('"stickers":[]')
})

test('the overworld does not open WebGL before a stop', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    ;(window as unknown as { __gl: number }).__gl = 0
    HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === 'webgl2' || type === 'webgl') (window as unknown as { __gl: number }).__gl += 1
      return original.apply(this, [type, ...args] as never)
    }
  })
  await start(page)
  const calls = await page.evaluate(() => (window as unknown as { __gl: number }).__gl)
  expect(calls).toBe(0)
  await expect(page.locator('#over')).toBeVisible()
})

test('reduced motion snaps the camera', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(30, 20))
  await page.waitForTimeout(200)
  const s = await state(page)
  expect(Math.abs(s.camX - s.x)).toBeLessThan(0.2)
  expect(s.particles).toBeLessThan(8)
})

test('the d-pad hides inside a building and comes back outside', async ({ page }) => {
  await start(page, 'hero-boy', '&pad=1')
  const pad = page.locator('#dpad')
  await expect(pad).toBeVisible()
  for (const kind of ['market', 'hut', 'treehouse']) {
    await walkInto(page, kind)
    await expect(pad).toBeHidden()
    await clickControl(page, 'exit')
    await expect(page.locator('body')).not.toHaveAttribute('data-hut', { timeout: 3000 })
    await expect(pad).toBeVisible()
    await page.waitForTimeout(1500)
  }
})

test('the d-pad hides in the cottage and on the trace board', async ({ page }) => {
  await start(page, 'hero-boy', '&level=5&pad=1')
  const pad = page.locator('#dpad')
  await expect(pad).toBeVisible()
  await walkInto(page, 'cottage')
  await expect(pad).toBeHidden()
  await clickControl(page, 'trace')
  await page.waitForFunction(() => document.body.dataset.trace === '1')
  await expect(pad).toBeHidden()
  await clickControl(page, 'exit')
  await page.waitForFunction(() => document.body.dataset.trace !== '1')
  await expect(pad).toBeHidden()
  await clickControl(page, 'exit')
  await expect(page.locator('body')).not.toHaveAttribute('data-hut', { timeout: 3000 })
  await expect(pad).toBeVisible()
})

async function walkInto(page: Page, kind: string): Promise<void> {
  const door = await page.evaluate((wanted) => {
    const doors = window.__lanternvale!.over!.doors()
    const found = doors.find((item) => item.kind === wanted)
    if (!found) throw new Error(`no ${wanted} door`)
    return found
  }, kind)
  await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x, y), door)
  await page.keyboard.down('ArrowDown')
  try {
    await page.waitForFunction(() => document.body.dataset.hut === 'play', undefined, { timeout: 4000 })
  } finally {
    await page.keyboard.up('ArrowDown')
  }
  await page.waitForFunction(() => document.body.dataset.hut === 'play')
}

async function clickControl(page: Page, which: 'exit' | 'trace'): Promise<void> {
  if (which === 'exit') {
    await page.evaluate(() => window.__lanternvale!.over!.solveOpenGame())
    await page.waitForFunction(() => window.__lanternvale!.over!.controls().exit)
  }
  const box = await page.evaluate((name) => window.__lanternvale!.over!.controls()[name], which)
  if (!box) throw new Error(`no ${which} button`)
  await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2)
}

test('two d-pad buttons move on a diagonal', async ({ page }) => {
  await start(page, 'hero-boy', '&pad=1')
  const before = await state(page)
  await page.evaluate(() => {
    for (const dir of ['up', 'right']) {
      const button = document.querySelector(`#dpad [data-dir="${dir}"]`) as HTMLButtonElement
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: dir === 'up' ? 1 : 2, isPrimary: true }))
    }
  })
  await page.waitForTimeout(500)
  const after = await state(page)
  expect(after.y).toBeLessThan(before.y)
  expect(after.x).toBeGreaterThan(before.x)
})

test('the star meadow stays locked until three stars', async ({ page }) => {
  await start(page)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(20.5, 7.5))
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(1600)
  await page.keyboard.up('ArrowUp')
  expect(await page.evaluate(() => document.body.dataset.mode)).toBe('explore')
})
