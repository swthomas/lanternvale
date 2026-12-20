import { expect, test, type Page } from '@playwright/test'
import { gzipSync } from 'node:zlib'
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const played: string[] = []
    ;(window as unknown as { __played: string[] }).__played = played
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true,
      get() {
        return (this as HTMLMediaElement & { __src?: string }).__src || ''
      },
      set(value: string) {
        ;(this as HTMLMediaElement & { __src?: string }).__src = String(value)
        played.push(String(value))
      },
    })
    HTMLMediaElement.prototype.play = function play() {
      window.setTimeout(() => this.dispatchEvent(new Event('ended')), 20)
      return Promise.resolve()
    }
  })
}

test.beforeEach(({ browserName }, testInfo) => {
  if (testInfo.title === 'first load stays under the transfer budget') return
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
})

async function startIsland(page: Page, extra = ''): Promise<void> {
  await stubAudio(page)
  await page.goto(`/?world=2&test=1${extra}`)
  await page.locator('#hero-boy').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'explore')
}

test('the island walk starts and the grown-ups credits stay', async ({ page, browserName }, testInfo) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
  await startIsland(page)
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-start.png` })
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(280)
  await page.keyboard.up('ArrowRight')
  const state = await page.evaluate(() => window.__lanternvale!.over!.state()) as { x: number; running: boolean }
  expect(state.running).toBe(true)
  expect(state.x).toBeGreaterThan(15)
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-village.png` })
  const gate = page.getByRole('button', { name: 'Grown-ups' })
  const box = await gate.boundingBox()
  expect(box).toBeTruthy()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1800)
  await page.mouse.up()
  await expect(page.locator('#credits')).toContainText('Phonicademy')
  await expect(page.locator('#credits')).toContainText('Kenney')
})

test('shows the hero picker when the village canvas can start', async ({ page, browserName }, testInfo) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Boy' })).toBeVisible()
  await expect(page.getByRole('heading', { name: "This tablet can't show the village" })).toBeHidden()
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-unsupported.png` })
})

test('hard stop ends the session', async ({ page, browserName }, testInfo) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
  await stubAudio(page)
  await page.goto('/?world=2&test=1&stopIn=1200')
  await page.locator('#hero-boy').click()
  await expect(page.getByRole('heading', { name: 'All done for today.' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Walk' })).toBeHidden()
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-stopped.png` })
})

test('grown-ups can set the timer', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on this machine crashes while painting the overworld canvas')
  await startIsland(page)
  const gate = page.getByRole('button', { name: 'Grown-ups' })
  const box = await gate.boundingBox()
  expect(box).toBeTruthy()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1800)
  await page.mouse.up()
  await expect(page.getByRole('heading', { name: 'Session' })).toBeVisible()
  await page.getByRole('button', { name: '5 minutes', exact: true }).click()
  const saved = await page.evaluate(() => localStorage.getItem('lanternvale.v1'))
  expect(saved).toContain('"sessionMinutes":5')
  await page.getByRole('button', { name: 'Reset progress' }).click()
  await page.getByRole('button', { name: 'Yes, reset Explorer' }).click()
  await expect(page.locator('#parent-status')).toContainText('Letters: not started.')
})

test('first load stays under the transfer budget', async () => {
  const bytes = walk('dist')
  const js = readdirSync('dist/assets').filter((name) => name.endsWith('.js'))
  const gzip = js.reduce((sum, name) => sum + gzipSync(readFileSync(join('dist/assets', name))).length, 0)
  mkdirSync('docs', { recursive: true })
  const prior = exists(join('docs', 'measurements.json'))
    ? JSON.parse(readFileSync('docs/measurements.json', 'utf8'))
    : {}
  prior.distBytes = bytes
  prior.gzipJsBytes = gzip
  writeFileSync('docs/measurements.json', JSON.stringify(prior, null, 2))
  expect(bytes).toBeLessThanOrEqual(8 * 1024 * 1024)
})

function walk(dir: string): number {
  let total = 0
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    const info = statSync(path)
    total += info.isDirectory() ? walk(path) : info.size
  }
  return total
}

function exists(path: string): boolean {
  try {
    statSync(path)
    return true
  } catch {
    return false
  }
}
