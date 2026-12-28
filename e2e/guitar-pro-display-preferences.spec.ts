import { test, expect, type Page } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createGuitarProPractice,
  teardownPracticeFixture,
  getSettings,
  updateGuitarProDisplay,
  type PracticeFixture,
  type GuitarProDisplayPreferences,
  openExecution,
} from './helpers/api'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FIXTURE_PATH = path.join(__dirname, 'fixtures/12-bar-blues.gp')

const DEFAULT_DISPLAY: GuitarProDisplayPreferences = {
  size: 'comfortable',
  zoom: 100,
  showChordDiagrams: true,
  heatmapColorScheme: 'singleAccent',
  heatmapLabelMode: 'none',
  heatmapRootSource: 'auto',
  heatmapManualRoot: 'C',
}

async function waitForSettings(
  predicate: (prefs: GuitarProDisplayPreferences | null) => boolean,
): Promise<GuitarProDisplayPreferences | null> {
  for (let i = 0; i < 20; i++) {
    const settings = await getSettings()
    if (predicate(settings.guitarProDisplay)) return settings.guitarProDisplay
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('Timed out waiting for /settings to reflect the expected guitarProDisplay')
}

async function openSettingsPanel(page: Page) {
  await expect(page.getByRole('button', { name: 'Ajustes de vista' })).toBeEnabled({
    timeout: 30_000,
  })
  await page.getByRole('button', { name: 'Ajustes de vista' }).click()
  await expect(page.getByText('Tamaño', { exact: true })).toBeVisible()
  return page.locator('.gp-settings-panel')
}

test.describe('Guitar Pro display preferences (issue #363)', () => {
  let fixture: PracticeFixture
  let originalDisplay: GuitarProDisplayPreferences | null

  test.beforeEach(async ({ page }) => {
    originalDisplay = (await getSettings()).guitarProDisplay
    // Reset to a known baseline first — the shared settings singleton may
    // already hold whatever the developer was last using in their own session.
    await updateGuitarProDisplay(DEFAULT_DISPLAY)
    fixture = await createGuitarProPractice(
      `E2E display-prefs ${Date.now()}`,
      FIXTURE_PATH,
      '12-bar-blues.gp',
    )
    await openExecution(page, fixture.practiceId)
  })

  test.afterEach(async () => {
    // The settings row is a shared singleton (single-user app) — restore it so
    // running this suite never leaves the developer's own dev-session prefs changed.
    await updateGuitarProDisplay(originalDisplay)
    await teardownPracticeFixture(fixture)
  })

  test('size presets change the tab container sizing and persist', async ({ page }) => {
    const settings = await openSettingsPanel(page)
    const container = page.locator('.gp-tab-container')

    await settings.getByRole('button', { name: 'Completo', exact: true }).click()
    await expect(container).toHaveAttribute('style', /max-height:\s*none/)
    await waitForSettings((p) => p?.size === 'full')

    await settings.getByRole('button', { name: 'Compacto', exact: true }).click()
    await expect(container).toHaveAttribute('style', /max-height:\s*40vh/)
    await waitForSettings((p) => p?.size === 'compact')

    await settings.getByRole('button', { name: 'Cómodo', exact: true }).click()
    await expect(container).toHaveAttribute('style', /max-height:\s*60vh/)
    await waitForSettings((p) => p?.size === 'comfortable')
  })

  test('dragging the zoom slider updates the live % and persists on release', async ({ page }) => {
    await openSettingsPanel(page)
    await expect(page.getByText(/^Zoom: 100%$/)).toBeVisible()

    const handle = page.locator('.p-slider-handle')
    const box = await handle.boundingBox()
    if (!box) throw new Error('slider handle not found')

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 10 })

    // Still dragging: live preview updates but nothing is persisted yet.
    await expect(page.getByText(/^Zoom: \d+%$/)).not.toHaveText('Zoom: 100%')
    const mid = await getSettings()
    expect(mid.guitarProDisplay?.zoom).toBe(100)

    await page.mouse.up()

    const finalText = await page.getByText(/^Zoom: \d+%$/).textContent()
    const finalZoom = Number(finalText!.match(/(\d+)%/)![1])
    expect(finalZoom).toBeGreaterThan(100)

    await waitForSettings((p) => p?.zoom === finalZoom)
  })

  test('chord diagram visibility toggle persists', async ({ page }) => {
    const settings = await openSettingsPanel(page)
    // Single button whose own label flips between "Visibles" and "Ocultos".
    const toggle = settings.getByRole('button', { name: /Visibles|Ocultos/ })

    await expect(toggle).toHaveText('Visibles')
    await toggle.click()
    await expect(toggle).toHaveText('Ocultos')
    await waitForSettings((p) => p?.showChordDiagrams === false)

    await toggle.click()
    await expect(toggle).toHaveText('Visibles')
    await waitForSettings((p) => p?.showChordDiagrams === true)
  })
})
