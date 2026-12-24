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
  await page.waitForTimeout(200)
}

test('dock pier, sailing, harbor, and lagoon landing stay visually clean', async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true })
  await start(page)
  await page.evaluate(() => window.__lanternvale!.over!.teleport(40.6, 17.6))
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${SHOTS}/pass_y_bridge_landing.png` })

  const dock = await page.evaluate(() => window.__lanternvale!.over!.landmarks().find((item) => item.kind === 'dock' || item.kind === 'sail'))
  expect(dock).toBeTruthy()
  if (dock) await page.evaluate(({ x, y }) => window.__lanternvale!.over!.teleport(x + 6.2, y), dock)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${SHOTS}/pass_y_dock_pier.png` })
  await page.evaluate(() => window.__lanternvale!.over!.sail())
  await page.waitForFunction(() => document.body.dataset.sail === '1' || document.body.dataset.harbor === 'play', undefined, { timeout: 5000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${SHOTS}/pass_y_sailing.png` })
  await page.waitForFunction(() => document.body.dataset.harbor === 'play', undefined, { timeout: 6000 })
  await page.screenshot({ path: `${SHOTS}/pass_y_harbor.png` })
})
