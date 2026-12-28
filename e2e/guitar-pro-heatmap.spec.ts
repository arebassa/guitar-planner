import { test, expect } from '@playwright/test'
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

const CHROMATIC_ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const INTERVAL_LABELS = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7']
const CATEGORICAL_COLORS = ['#22d3ee', '#34d399', '#fbbf24', '#fb923c', '#ef4444']

test.describe('Guitar Pro heatmap (issue #363/#358)', () => {
  let fixture: PracticeFixture
  let originalDisplay: GuitarProDisplayPreferences | null

  test.beforeEach(async ({ page }) => {
    // Color scheme / label mode / root source chips persist to the shared
    // settings singleton on every click — capture it so we can restore the
    // developer's own dev-session prefs afterwards (single-user app, ADR-0001).
    originalDisplay = (await getSettings()).guitarProDisplay
    fixture = await createGuitarProPractice(
      `E2E heatmap ${Date.now()}`,
      FIXTURE_PATH,
      '12-bar-blues.gp',
    )
    await openExecution(page, fixture.practiceId)
    await expect(page.getByRole('button', { name: 'Mapa de calor' })).toBeEnabled({
      timeout: 30_000,
    })
    await page.getByRole('button', { name: 'Mapa de calor' }).click()
    await expect(page.locator('.gp-heatmap svg g circle').first()).toBeVisible()
  })

  test.afterEach(async () => {
    await updateGuitarProDisplay(originalDisplay)
    await teardownPracticeFixture(fixture)
  })

  async function openSettings(page: import('@playwright/test').Page) {
    await page.getByRole('button', { name: 'Ajustes de vista' }).click()
    await expect(page.getByText('Color del mapa de calor')).toBeVisible()
    return page.locator('.gp-settings-panel')
  }

  test('toggling the heatmap shows and hides fretboard markers', async ({ page }) => {
    const markers = page.locator('.gp-heatmap svg g circle')
    expect(await markers.count()).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Mapa de calor' }).click()
    await expect(page.locator('.gp-heatmap')).toHaveCount(0)

    await page.getByRole('button', { name: 'Mapa de calor' }).click()
    await expect(page.locator('.gp-heatmap svg g circle').first()).toBeVisible()
  })

  test('all 4 color schemes change the marker fill colour', async ({ page }) => {
    const settings = await openSettings(page)
    const firstMarker = page.locator('.gp-heatmap svg g circle').first()

    const schemeLabels = ['Acento único', 'Cian → Rojo', 'Cian → Ámbar → Rojo', 'Categorías']
    const fills = new Set<string>()
    let previousFill: string | null = null
    for (const label of schemeLabels) {
      await settings.getByRole('button', { name: label, exact: true }).click()
      // Wait for Angular to actually re-render before reading the attribute —
      // otherwise a fast read can race the change and see the stale value.
      await expect.poll(() => firstMarker.getAttribute('fill')).not.toBe(previousFill)
      const fill = await firstMarker.getAttribute('fill')
      expect(fill).toBeTruthy()
      fills.add(fill!)
      previousFill = fill
    }
    // Every scheme must produce a genuinely different colour expression.
    expect(fills.size).toBe(schemeLabels.length)

    // 'categorical' resolves to one of exactly 5 fixed hex colours, no gradient.
    const categoricalFill = (await firstMarker.getAttribute('fill'))!.toLowerCase()
    expect(CATEGORICAL_COLORS).toContain(categoricalFill)
  })

  test('label mode "none" renders no text in markers', async ({ page }) => {
    const settings = await openSettings(page)
    await settings.getByRole('button', { name: 'Ninguno', exact: true }).click()
    await expect(page.locator('.gp-heatmap svg g text')).toHaveCount(0)
  })

  test('label mode "count" renders the usage count as a number', async ({ page }) => {
    const settings = await openSettings(page)
    const countChip = settings.getByRole('button', { name: 'Nº de veces', exact: true })
    await countChip.click()
    // Wait for the chip's own active-class binding rather than reading right
    // after the click — the click only fires the event, it doesn't wait for
    // Angular to re-render the labels, and allTextContents() (unlike
    // toHaveText-style assertions) does not retry. See the "note" test and
    // the "interval" test's first read below for the same fix.
    await expect(countChip).toHaveClass(/speed-chip--active/)
    const texts = await page.locator('.gp-heatmap svg g text').allTextContents()
    expect(texts.length).toBeGreaterThan(0)
    for (const t of texts) expect(t.trim()).toMatch(/^\d+$/)
  })

  test('label mode "note" renders a chromatic note name', async ({ page }) => {
    const settings = await openSettings(page)
    const noteChip = settings.getByRole('button', { name: 'Nota', exact: true })
    await noteChip.click()
    await expect(noteChip).toHaveClass(/speed-chip--active/)
    const texts = await page.locator('.gp-heatmap svg g text').allTextContents()
    expect(texts.length).toBeGreaterThan(0)
    for (const t of texts) expect(CHROMATIC_ROOTS).toContain(t.trim())
  })

  test('label mode "interval" renders a scale-degree label, and root source changes it', async ({
    page,
  }) => {
    const settings = await openSettings(page)
    const intervalChip = settings.getByRole('button', { name: 'Intervalo', exact: true })
    await intervalChip.click()
    await expect(intervalChip).toHaveClass(/speed-chip--active/)
    const autoTexts = await page.locator('.gp-heatmap svg g text').allTextContents()
    expect(autoTexts.length).toBeGreaterThan(0)
    for (const t of autoTexts) expect(INTERVAL_LABELS).toContain(t.trim())

    // Tonic source picker only appears once label mode is 'interval'.
    await expect(settings.getByText('Tónica', { exact: true })).toBeVisible()
    await settings.getByRole('button', { name: 'Manual', exact: true }).click()

    const heatmapTexts = page.locator('.gp-heatmap svg g text')

    // Wait for each chip's own active-class binding rather than diffing
    // rendered text against a "before" snapshot — the active class updates in
    // the exact same change-detection pass as the labels, so once it's set
    // the labels are already correct too. Comparing against a "before" text
    // snapshot instead would be a coincidence-prone race whenever the
    // auto-detected root happens to already equal the root just clicked.
    const cChip = settings.getByRole('button', { name: 'C', exact: true })
    await cChip.click()
    await expect(cChip).toHaveClass(/speed-chip--active/)
    const rootCTexts = (await heatmapTexts.allTextContents()).map((t) => t.trim())
    for (const t of rootCTexts) expect(INTERVAL_LABELS).toContain(t)

    const fSharpChip = settings.getByRole('button', { name: 'F#', exact: true })
    await fSharpChip.click()
    await expect(fSharpChip).toHaveClass(/speed-chip--active/)
    const rootFSharpTexts = (await heatmapTexts.allTextContents()).map((t) => t.trim())
    for (const t of rootFSharpTexts) expect(INTERVAL_LABELS).toContain(t)

    // A tritone apart from C — for any piece using more than a single pitch
    // class, the resulting interval labels must differ.
    expect(rootFSharpTexts).not.toEqual(rootCTexts)
  })
})
