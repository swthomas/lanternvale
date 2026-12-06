import { expect, test, type Page } from '@playwright/test'
import { gzipSync } from 'node:zlib'
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const played: string[] = []
    ;(window as unknown as { __played: string[] }).__played = played
    // This WebKit build crashes if a real media pipeline starts while WebGL is active.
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

async function played(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __played?: string[] }).__played ?? [])
}

test('both tasks can be played', async ({ page }, testInfo) => {
  await stubAudio(page)
  await page.goto('/?test=1')
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-start.png` })
  await page.getByRole('button', { name: "I'm here" }).click()
  await page.waitForFunction(() => document.body.dataset.mode === 'walk')
  await page.waitForTimeout(250)
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-village.png` })

  const letters = await page.evaluate(() => window.__lanternvale?.screenPoint('letters'))
  expect(letters).toBeTruthy()
  await page.mouse.click(letters!.x, letters!.y)
  await page.waitForFunction(() => document.body.dataset.mode === 'letters', undefined, { timeout: 20_000 })
  await page.waitForFunction(() => {
    const list = (window as unknown as { __played?: string[] }).__played ?? []
    return list.some((src) => src.includes('ph-s.m4a')) && document.body.dataset.busy === '0'
  })
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-letters.png` })

  const wrong = await page.evaluate(() => window.__lanternvale?.screenPoint('choice', 1))
  await page.mouse.click(wrong!.x, wrong!.y)
  await page.waitForFunction(() => document.body.dataset.last === 'model')
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-model.png` })
  await page.waitForFunction(() => document.body.dataset.busy === '0')
  await page.waitForTimeout(350)
  const right = await page.evaluate(() => window.__lanternvale?.screenPoint('choice', 0))
  await page.mouse.click(right!.x, right!.y)
  await page.waitForFunction(() => document.body.dataset.last === 'praise')

  await page.getByRole('button', { name: 'Walk' }).click()
  await page.waitForFunction(() => document.body.dataset.mode === 'walk')
  await page.waitForFunction(
    () => {
      const point = window.__lanternvale?.screenPoint('numbers')
      if (!point) return false
      return point.x > 48 && point.x < window.innerWidth - 48 && point.y > 48 && point.y < window.innerHeight - 48
    },
    undefined,
    { timeout: 20_000 },
  )
  const numbers = await page.evaluate(() => window.__lanternvale?.screenPoint('numbers'))
  await page.mouse.click(numbers!.x, numbers!.y)
  await page.waitForFunction(() => document.body.dataset.mode === 'numbers', undefined, { timeout: 25_000 })
  await page.waitForFunction(() => {
    const list = (window as unknown as { __played?: string[] }).__played ?? []
    return list.some((src) => src.includes('say-how-many.m4a')) && document.body.dataset.busy === '0'
  })
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-numbers.png` })
  const three = await page.evaluate(() => window.__lanternvale?.screenPoint('choice', 1))
  await page.mouse.click(three!.x, three!.y)
  await page.waitForFunction(() => document.body.dataset.item?.startsWith('group-4'))
  await page.waitForFunction(() => document.body.dataset.busy === '0')
  await page.waitForTimeout(400)
  const four = await page.evaluate(() => window.__lanternvale?.screenPoint('choice', 1))
  await page.mouse.click(four!.x, four!.y)
  await page.waitForFunction(() => {
    const raw = localStorage.getItem('lanternvale.v1')
    if (!raw) return false
    const save = JSON.parse(raw) as { letters: { correct: number }; numbers: { correct: number } }
    return save.letters.correct >= 1 && save.numbers.correct >= 2
  })

  const heard = await played(page)
  expect(heard.some((src) => src.includes('say-find-sound.m4a'))).toBe(true)
  expect(heard.some((src) => src.includes('ph-s.m4a'))).toBe(true)
  expect(heard.some((src) => src.includes('say-find-many.m4a'))).toBe(true)

  const stats = await page.evaluate(() => window.__lanternvale?.stats())
  expect(stats).toBeTruthy()
  expect(stats!.calls).toBeGreaterThan(0)
  expect(stats!.calls).toBeLessThanOrEqual(40)
  expect(stats!.triangles).toBeGreaterThan(0)
  expect(stats!.triangles).toBeLessThanOrEqual(40_000)
  expect(stats!.pixelRatio).toBeLessThanOrEqual(1)
  expect(stats!.height).toBeLessThanOrEqual(720)

  mkdirSync('docs', { recursive: true })
  const prior = exists(join('docs', 'measurements.json'))
    ? JSON.parse(readFileSync('docs/measurements.json', 'utf8'))
    : {}
  prior[testInfo.project.name] = stats
  writeFileSync('docs/measurements.json', JSON.stringify(prior, null, 2))
})

test('shows a friendly screen without WebGL 2', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === 'webgl2') return null
      return original.apply(this, [type, ...args] as never)
    }
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: "This tablet can't show the village" })).toBeVisible()
  await expect(page.getByRole('button', { name: "I'm here" })).toBeHidden()
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-unsupported.png` })
})

test('hard stop ends the session', async ({ page }, testInfo) => {
  await stubAudio(page)
  await page.goto('/?test=1&stopIn=1200')
  await page.getByRole('button', { name: "I'm here" }).click()
  await expect(page.getByRole('heading', { name: 'All done for today.' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Walk' })).toBeHidden()
  const heard = await played(page)
  expect(heard.some((src) => src.includes('say-done.m4a'))).toBe(true)
  await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}-stopped.png` })
})

test('grown-ups can set the timer', async ({ page }) => {
  await stubAudio(page)
  await page.goto('/?test=1')
  await page.getByRole('button', { name: "I'm here" }).click()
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
