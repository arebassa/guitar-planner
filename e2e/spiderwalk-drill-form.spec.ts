import { test, expect, type Page } from '@playwright/test'

// Real API calls, matching the helpers/api.ts convention, to clean up
// whatever the form creates through the UI (never depends on pre-existing rows).
const API_URL = process.env['API_URL'] ?? 'http://e2e-backend:3000'

async function deleteSpiderwalkDrillByName(name: string): Promise<void> {
  const res = await fetch(`${API_URL}/library/spiderwalk-drills?q=${encodeURIComponent(name)}`)
  const drills = (await res.json()) as { id: string; name: string }[]
  for (const drill of drills.filter((d) => d.name === name)) {
    await fetch(`${API_URL}/library/spiderwalk-drills/${drill.id}`, { method: 'DELETE' })
  }
}

// Angular CDK drag-drop listens for pointer events, not the native HTML5
// Drag and Drop API — Playwright's own dragTo() uses native DnD and silently
// does nothing against a cdkDropList. Driving the mouse manually through
// down/move/move/up (with a mid-drag pause) reliably crosses CDK's own
// movement threshold and lets it settle into the drop position.
async function dragChip(page: Page, fromIndex: number, toIndex: number): Promise<void> {
  const chips = page.locator('.step-chip')
  const from = (await chips.nth(fromIndex).boundingBox())!
  const to = (await chips.nth(toIndex).boundingBox())!

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  // A small initial move is required to cross Angular CDK's own drag-start
  // threshold before jumping toward the target — without it, an occasional
  // run has the big first move land before CDK has registered the pointer
  // as "dragging" yet, so the whole gesture gets swallowed as a click and
  // the reorder silently never happens. Same fix applied to
  // looper-exercise-form.spec.ts's identical helper.
  await page.mouse.move(from.x + from.width / 2 + 5, from.y + from.height / 2 + 5)
  await page.waitForTimeout(50)
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
  await page.waitForTimeout(100)
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 })
  await page.waitForTimeout(50)
  await page.mouse.up()
}

test.describe('Spiderwalk drill form (issue #388, ADR-0050, issue #391)', () => {
  test('the live AlphaTab preview renders as steps are added, with no empty-drill crash', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')

    // Regression check: the #previewContainer div used to only exist in the
    // DOM once steps().length > 0, but AlphaTab was initialized against it
    // unconditionally on ngOnInit — crashing on every single "new drill" page
    // load (an empty drill always starts at 0 steps) and permanently wedging
    // previewError() to true, since the div could then never reappear.
    await expect(page.locator('.preview-container')).toBeAttached()
    await expect(page.getByText('Añade steps para ver el preview')).toBeVisible()

    await page.getByRole('button', { name: 'Añadir step' }).click()

    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Error al renderizar el preview')).toHaveCount(0)
  })

  test('technique and display-mode labels translate correctly even with a slow/delayed i18n fetch', async ({
    page,
    context,
  }) => {
    // Regression check: the technique/display-mode option arrays used to
    // pre-translate their labels once via t.instant() at field-initialization
    // time — before the async-loaded translations file was necessarily
    // ready. On a cold/cache-cleared load that race was lost, permanently
    // freezing the labels at their untranslated i18n keys (e.g.
    // "library.spiderwalk_drill.display.tab" instead of "Tablatura"), since
    // those were plain arrays, never re-evaluated once translations arrived.
    // Delaying the i18n fetch here reliably loses that race every time.
    await context.route('**/assets/i18n/es.json', async (route) => {
      await new Promise((r) => setTimeout(r, 800))
      await route.continue()
    })

    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: /Añadir step|Steps/i }).click({ timeout: 15_000 })
    await page.waitForTimeout(1200)

    await expect(page.getByText('Tablatura', { exact: true })).toBeVisible()
    await expect(page.getByText('Pentagrama', { exact: true })).toBeVisible()
    // The newly-added (and auto-selected) step's technique select shows the
    // full translated label in the detail panel.
    await expect(page.getByText('Picado libre', { exact: true }).first()).toBeVisible()
    await expect(page.getByText(/library\.spiderwalk_drill/)).toHaveCount(0)
  })

  test('does not offer a duplicate-step action — only the chip remove (×) and the panel Eliminar action', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')

    await page.getByRole('button', { name: 'Añadir step' }).click()

    await expect(page.getByRole('button', { name: 'Duplicar step' })).toHaveCount(0)
    await expect(page.locator('.step-chip__remove')).toHaveCount(1)
    await expect(
      page.locator('.step-detail-panel').getByRole('button', { name: 'Eliminar step' }),
    ).toHaveCount(1)
  })

  test('renders each step as a compact one-line chip', async ({ page }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const label = await page.locator('.step-chip__label').first().innerText()
    expect(label.replace(/\s+/g, ' ').trim()).toBe('D: 1 Tr: 1 C: 6 Tc: L')
  })

  test('clicking a chip selects it and shows its fields in the shared detail panel', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    // addStep() auto-selects the newest step — chip 3 (fret 3) is selected now.
    await expect(page.locator('#step-fret input')).toHaveValue('3')

    await page.locator('.step-chip').first().click()
    await expect(page.locator('#step-fret input')).toHaveValue('1')
    await expect(page.locator('.step-chip').first()).toHaveClass(/step-chip--selected/)

    // Re-clicking the already-selected chip is a no-op — same values stay.
    await page.locator('.step-chip').first().click()
    await expect(page.locator('#step-fret input')).toHaveValue('1')
  })

  test('editing a field in the detail panel updates the selected step, not any other step', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()
    await page.getByRole('button', { name: 'Añadir step' }).click()
    await page.locator('.step-chip').first().click()

    const fretInput = page.locator('#step-fret input')
    await fretInput.focus()
    await fretInput.selectText()
    await fretInput.pressSequentially('9')
    await fretInput.blur()

    await expect(page.locator('.step-chip').first().locator('.step-chip__label')).toContainText(
      'Tr: 9',
    )
    // The second step's own fret (2) is untouched.
    await expect(page.locator('.step-chip').nth(1).locator('.step-chip__label')).toContainText(
      'Tr: 2',
    )
  })

  test('deleting the selected step (via the panel) selects the step that now occupies its position', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    // Select the middle step (fret 2).
    await page.locator('.step-chip').nth(1).click()
    await expect(page.locator('#step-fret input')).toHaveValue('2')

    await page.locator('.step-detail-panel').getByRole('button', { name: 'Eliminar step' }).click()

    // The step that was third (fret 3) now occupies index 1 and is selected.
    // (.step-chip also matches the trailing "+ Añadir" chip, hence :not().)
    await expect(page.locator('.step-chip:not(.step-chip--add)')).toHaveCount(2)
    await expect(page.locator('#step-fret input')).toHaveValue('3')
  })

  test('deleting the selected LAST step selects the new last step', async ({ page }) => {
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    // The last step (fret 3) is already auto-selected.
    await page.locator('.step-detail-panel').getByRole('button', { name: 'Eliminar step' }).click()

    await expect(page.locator('.step-chip:not(.step-chip--add)')).toHaveCount(2)
    await expect(page.locator('#step-fret input')).toHaveValue('2')
  })

  test('deleting the only step clears the selection and the panel disappears', async ({ page }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    await page.locator('.step-detail-panel').getByRole('button', { name: 'Eliminar step' }).click()

    await expect(page.locator('.step-detail-panel')).toHaveCount(0)
    await expect(page.getByText('Añade al menos un step para definir el patrón.')).toBeVisible()
  })

  test('deleting a chip via its own × control removes that step without opening the panel for it', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await page.locator('.step-chip').first().click() // select step 1 (fret 1)

    await page.locator('.step-chip').nth(1).locator('.step-chip__remove').click()

    await expect(page.locator('.step-chip:not(.step-chip--add)')).toHaveCount(1)
    // Removing a step that wasn't selected must not disturb the current selection.
    await expect(page.locator('#step-fret input')).toHaveValue('1')
  })

  test('reordering via drag updates the step order and keeps the detail panel on the same step', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await page.locator('.step-chip').first().click() // select step 1 (fret 1)

    await dragChip(page, 0, 2)

    // moveItemInArray() runs inside the CDK drop handler, but the reordered
    // DOM only reflects it after Angular's next change-detection cycle —
    // reading .step-chip__label synchronously right after mouseup can catch
    // the pre-drop order. expect().toPass() retries the read until it
    // settles, instead of asserting against a single point-in-time snapshot.
    await expect(async () => {
      const labels = await page.locator('.step-chip__label').allInnerTexts()
      const frets = labels.map((l) => /Tr: (\d+)/.exec(l)![1])
      expect(frets).toEqual(['2', '3', '1'])
    }).toPass()

    // Panel still shows the step we had selected (fret 1), now at the last position.
    await expect(page.locator('#step-fret input')).toHaveValue('1')
  })

  test('finger, fret and string number inputs in the detail panel are distinct, non-overlapping boxes', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const panel = page.locator('.step-detail-panel')
    const fingerBox = (await panel.locator('p-inputnumber').nth(0).boundingBox())!
    const fretBox = (await panel.locator('p-inputnumber').nth(1).boundingBox())!
    const stringBox = (await panel.locator('p-inputnumber').nth(2).boundingBox())!

    expect(fingerBox.width).toBeLessThan(fretBox.width)
    expect(stringBox.width).toBeLessThan(fretBox.width)

    // Regression check: PrimeNG's inner <input> has no `type` attribute, so
    // the app's global `input[type='number'] { width: 100% }` rule silently
    // didn't match it — the input ignored its 56/64/72px wrapper entirely
    // and rendered at its unconstrained intrinsic width (~286px), spilling
    // out of its own field and overlapping the next one.
    expect(fretBox.x).toBeGreaterThanOrEqual(fingerBox.x + fingerBox.width)
    expect(stringBox.x).toBeGreaterThanOrEqual(fretBox.x + fretBox.width)
  })

  test('numeric fields have enough visible text room to show a 2-digit value, not clipped', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const fretInput = page
      .locator('.step-detail-panel')
      .locator('p-inputnumber')
      .nth(1)
      .locator('input')
    await fretInput.fill('22')
    await fretInput.blur()
    await expect(fretInput).toHaveValue('22')

    // Regression check: PrimeNG's theme gives this input a large default
    // right padding reserved for its increment/decrement button group,
    // which is an absolutely-positioned 40px overlay on the input's own
    // right edge (not a sibling laid out beside it) — left uncorrected,
    // that alone ate almost the entire wrapper width, leaving only a
    // sliver of visible room and clipping the digits. The field is
    // deliberately narrow (70px) with tight padding, so the visible text
    // room is intentionally tight too — this only needs to catch the right
    // padding ballooning back up (e.g. to PrimeNG's ~52px default), not
    // police the exact current width.
    const metrics = await fretInput.evaluate((el: HTMLInputElement) => {
      const s = getComputedStyle(el)
      return {
        clientWidth: el.clientWidth,
        paddingLeft: parseFloat(s.paddingLeft),
        paddingRight: parseFloat(s.paddingRight),
      }
    })
    const visibleTextWidth = metrics.clientWidth - metrics.paddingLeft - metrics.paddingRight
    expect(visibleTextWidth).toBeGreaterThan(16)
  })

  test('the digit sits near the left edge, not pushed toward the +/- button overlay', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const input = page
      .locator('.step-detail-panel')
      .locator('p-inputnumber')
      .nth(1)
      .locator('input')

    // Regression check: the +/- button group isn't a sibling laid out
    // beside the input — it's `position: absolute` on top of the input's
    // own right edge (a 40px overlay). text-align: center therefore centers
    // the digit across the input's FULL width, including the part hidden
    // under the buttons — pushing it to the right and leaving a
    // misleadingly large empty gap on the true left edge instead of a
    // small, consistent one.
    const info = await input.evaluate((el: HTMLInputElement) => {
      const s = getComputedStyle(el)
      return { textAlign: s.textAlign, paddingLeft: parseFloat(s.paddingLeft) }
    })
    expect(info.textAlign).not.toBe('center')
    expect(info.paddingLeft).toBeLessThanOrEqual(8)
  })

  test('the chip grid always uses a column count that is a multiple of 4, at a narrow and a wide viewport', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }

    async function columnCount(): Promise<number> {
      const template = await page
        .locator('.step-chip-list')
        .evaluate((el) => getComputedStyle(el).gridTemplateColumns)
      return template.trim().split(/\s+/).length
    }

    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.waitForTimeout(200)
    const wideColumns = await columnCount()
    expect(wideColumns).toBeGreaterThanOrEqual(4)
    expect(wideColumns % 4).toBe(0)

    await page.setViewportSize({ width: 480, height: 900 })
    await page.waitForTimeout(200)
    const narrowColumns = await columnCount()
    expect(narrowColumns).toBe(4) // never drops below 4 — the chip shrinks instead
  })

  test('chips stay a fixed, comfortable width instead of stretching on a wide screen', async ({
    page,
  }) => {
    // Regression check equivalent for the new chip design: the grid must
    // add more COLUMNS on a wide screen, not stretch each chip's own width.
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const chipBox = (await page.locator('.step-chip').first().boundingBox())!
    expect(chipBox.width).toBeLessThanOrEqual(140)
  })

  test('the preview hides the tuning header and tempo marking to minimize space used', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })

    const texts = await page.locator('.preview-container svg text').allTextContents()
    expect(texts.some((t) => t.includes('Tuning'))).toBe(false)
    expect(texts.some((t) => t.includes('='))).toBe(false)
  })

  test('renders all bars on a single line and centers it when it fits the preview', async ({
    page,
  }) => {
    // Regression check: LayoutMode.Page (the default) wraps each bar onto
    // its own line whenever the container isn't wide enough to fit two side
    // by side — a spiderwalk pattern should always read left-to-right as
    // one continuous sequence, not one bar per line. LayoutMode.Horizontal
    // fixes that, but never stretches/justifies to fill a given width on
    // its own, so .preview-container's width is set in JS
    // (sizePreviewContainerToContent(), driven by renderFinished and a
    // ResizeObserver on the wrap) to the pattern's real rendered width,
    // letting the wrap's flexbox center a correctly-sized box.
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 12; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })
    await page.waitForTimeout(300)

    // All 3 bars (12 steps) on the same line — same y position.
    const barNumbers = page.locator('.preview-container svg text[fill="#C80000"]')
    await expect(barNumbers).toHaveCount(3)
    const ys = await barNumbers.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y))
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(2)

    // Centered within the wrap: roughly equal gap on both sides.
    const info = await page.evaluate(() => {
      const wrap = document.querySelector('.preview-container-wrap')!
      const container = document.querySelector('.preview-container')!
      const wrapRect = wrap.getBoundingClientRect()
      const containerRect = container.getBoundingClientRect()
      return {
        leftGap: containerRect.x - wrapRect.x,
        rightGap: wrapRect.x + wrapRect.width - (containerRect.x + containerRect.width),
      }
    })
    expect(Math.abs(info.leftGap - info.rightGap)).toBeLessThan(5)
  })

  test('never overflows the page horizontally, even for a pattern too long for the given width', async ({
    page,
  }) => {
    // Regression check: the container's width was measured once and cached
    // — resizing the viewport afterwards (with no new step added, so no
    // AlphaTab re-render) left it stale, either overflowing a newly
    // narrower wrap (pushing the whole page into horizontal scroll) or
    // under-using a newly wider one. A ResizeObserver on the wrap now
    // re-clamps it on any container size change, not just on re-render.
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 12; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })
    await page.waitForTimeout(300)

    await page.setViewportSize({ width: 480, height: 900 })
    await page.waitForTimeout(300)

    const pageScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(pageScrollWidth).toBeLessThanOrEqual(480)
  })

  test('the chip list scrolls internally instead of growing the page indefinitely', async ({
    page,
  }) => {
    // The chip grid's column count is now computed dynamically from the
    // real container width (issue #391) — on a 1280px-wide viewport it
    // lands on 8 columns, not the fixed 4 columns this test used to assume,
    // so 12 steps no longer produce enough rows to overflow max-height:
    // 420px. Seeding a generous 100 steps through the real API (instead of
    // 100 rapid "Añadir step" clicks, which would also reintroduce the
    // auto-scroll/AlphaTab-render race the old comment on this test warned
    // about) guarantees enough rows regardless of the exact column count.
    const name = `E2E spiderwalk scroll cap ${Date.now()}`
    const steps = Array.from({ length: 100 }, (_, i) => ({
      finger: (i % 4) + 1,
      fret: i % 23,
      string: (i % 6) + 1,
      technique: 'free_picking' as const,
    }))
    const drill = (await (
      await fetch(`${API_URL}/library/spiderwalk-drills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, steps }),
      })
    ).json()) as { id: string }

    try {
      await page.setViewportSize({ width: 1280, height: 1400 })
      await page.goto(`/library/spiderwalk-drills/${drill.id}/edit`)
      await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })

      const list = page.locator('.step-chip-list')
      const info = await list.evaluate((el) => ({
        overflowY: getComputedStyle(el).overflowY,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      }))

      expect(info.overflowY).toBe('auto')
      expect(info.scrollHeight).toBeGreaterThan(info.clientHeight)
      // "Añadir step" is itself the last chip inside the scrollable
      // .step-chip-list (per spec), so it scrolling out of view with 100
      // steps is expected, not a regression. What must stay reachable
      // without scrolling the page is Guardar — it sits in .form-actions,
      // outside the internally-scrolled list.
      await expect(page.getByRole('button', { name: 'Guardar' })).toBeInViewport()
    } finally {
      await fetch(`${API_URL}/library/spiderwalk-drills/${drill.id}`, { method: 'DELETE' })
    }
  })

  test('the detail panel fields stack on mobile and sit in one row on desktop', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    await page.setViewportSize({ width: 1280, height: 900 })
    const fretBoxWide = (await page
      .locator('.step-detail-panel')
      .locator('p-inputnumber')
      .nth(1)
      .boundingBox())!
    const techniqueBoxWide = (await page.locator('#step-technique').boundingBox())!
    // Desktop: single row — technique sits beside the number fields, not below.
    expect(Math.abs(fretBoxWide.y - techniqueBoxWide.y)).toBeLessThan(20)

    await page.setViewportSize({ width: 480, height: 900 })
    await page.waitForTimeout(200)
    const fretBoxNarrow = (await page
      .locator('.step-detail-panel')
      .locator('p-inputnumber')
      .nth(1)
      .boundingBox())!
    const techniqueBoxNarrow = (await page.locator('#step-technique').boundingBox())!
    // Mobile: stacked — technique is below the number fields.
    expect(techniqueBoxNarrow.y).toBeGreaterThan(fretBoxNarrow.y + fretBoxNarrow.height)
  })

  test('splits a pattern longer than 4 steps into multiple 4/4 bars in the preview', async ({
    page,
  }) => {
    // See the viewport comment above ("chip list scrolls internally") — same
    // rapid-click + auto-scroll interaction with AlphaTab's Worker-based
    // render, avoided by keeping "Añadir step" in view throughout.
    await page.setViewportSize({ width: 1280, height: 1400 })
    await page.goto('/library/spiderwalk-drills/new')

    for (let i = 0; i < 9; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })

    // AlphaTab renders each bar's number in red (#C80000) — 9 steps at 4
    // quarter-note beats/bar (4/4 time signature) must produce exactly 3
    // bars, not one single bar holding all 9 notes.
    const barNumbers = page.locator('.preview-container svg text[fill="#C80000"]')
    await expect(barNumbers).toHaveCount(3)
    await expect(barNumbers).toHaveText(['1  ', '2  ', '3  '])
  })

  test('adding a step settles to a stable size instead of endlessly resizing', async ({ page }) => {
    // Regression check: a resize-driven re-render used to shrink
    // .preview-container to its measured content width, which changed the
    // wrap's height, which the same ResizeObserver was watching — each
    // resize scheduled another render, which shrank it again, forever. That
    // showed up as the whole preview visibly resizing/"vibrating" every time
    // a step was added. The observer must ignore height-only changes and
    // only react to real width changes, so the size settles once and stays put.
    await page.setViewportSize({ width: 700, height: 900 })
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 16; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })

    const heights: number[] = []
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(500)
      const h = await page
        .locator('.preview-container-wrap')
        .evaluate((el) => el.getBoundingClientRect().height)
      heights.push(Math.round(h))
    }
    expect(new Set(heights.slice(-4)).size).toBe(1)
  })

  test('filling in the name after touching it empty clears the error and enables Guardar', async ({
    page,
  }) => {
    // Regression check: pendingValidations/canSave are computed() signals
    // that read the reactive form's plain `.valid`/`.value` getters
    // directly — those aren't signals, so Angular never tracked them as a
    // dependency. Once the name field had been touched empty, the "El
    // nombre es obligatorio" error (and the disabled Guardar button) got
    // stuck forever: typing a valid name never invalidated the computed's
    // cache, since only the `steps`/`isTouched` signals were tracked.
    // Wrapping form.valueChanges in toSignal() gives the computed
    // something real to react to.
    const name = `E2E spiderwalk save-fix ${Date.now()}`
    try {
      await page.goto('/library/spiderwalk-drills/new')

      await page.locator('#drill-name').click()
      await page.locator('#drill-name').blur()
      await page.getByRole('button', { name: 'Añadir step' }).click()
      await expect(page.locator('.preview-container svg').first()).toBeVisible({
        timeout: 10_000,
      })
      await expect(
        page.locator('.error-text', { hasText: 'El nombre es obligatorio' }),
      ).toBeVisible()

      await page.locator('#drill-name').fill(name)

      await expect(
        page.locator('.error-text', { hasText: 'El nombre es obligatorio' }),
      ).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()

      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page).toHaveURL(/\/library\/spiderwalk-drills$/)
      await expect(page.getByText(name)).toBeVisible()
    } finally {
      await deleteSpiderwalkDrillByName(name)
    }
  })

  test('the traste field clamps an out-of-range typed value before it is saved, not just on blur', async ({
    page,
  }) => {
    // Regression check: onSelectedStepFieldChange used to write the raw
    // (onInput) value straight into the steps signal with no clamping.
    // PrimeNG only visually corrects an out-of-range value back to min/max
    // on blur — it doesn't re-fire (onInput) for that correction — so
    // typing e.g. "99" and saving immediately (no blur in between, e.g.
    // clicking Guardar right after typing) used to persist the raw
    // out-of-range value.
    const name = `E2E spiderwalk fret clamp ${Date.now()}`
    try {
      await page.goto('/library/spiderwalk-drills/new')
      await page.locator('#drill-name').fill(name)
      await page.getByRole('button', { name: 'Añadir step' }).click()

      const fretInput = page
        .locator('.step-detail-panel')
        .locator('p-inputnumber')
        .nth(1)
        .locator('input')
      await fretInput.focus()
      await fretInput.selectText()
      await fretInput.pressSequentially('99')

      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page).toHaveURL(/\/library\/spiderwalk-drills$/, { timeout: 10_000 })

      const res = await fetch(`${API_URL}/library/spiderwalk-drills?q=${encodeURIComponent(name)}`)
      const drills = (await res.json()) as {
        id: string
        name: string
        steps: { fret: number }[]
      }[]
      const created = drills.find((d) => d.name === name)!
      expect(created.steps[0].fret).toBe(22)
    } finally {
      await deleteSpiderwalkDrillByName(name)
    }
  })

  test('accepts fret 0 (open string)', async ({ page }) => {
    const name = `E2E spiderwalk open string ${Date.now()}`
    try {
      await page.goto('/library/spiderwalk-drills/new')
      await page.locator('#drill-name').fill(name)
      await page.getByRole('button', { name: 'Añadir step' }).click()

      const fretInput = page
        .locator('.step-detail-panel')
        .locator('p-inputnumber')
        .nth(1)
        .locator('input')
      await fretInput.focus()
      await fretInput.selectText()
      await fretInput.pressSequentially('0')
      await fretInput.blur()
      await expect(fretInput).toHaveValue('0')

      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page).toHaveURL(/\/library\/spiderwalk-drills$/, { timeout: 10_000 })

      const res = await fetch(`${API_URL}/library/spiderwalk-drills?q=${encodeURIComponent(name)}`)
      const drills = (await res.json()) as {
        id: string
        name: string
        steps: { fret: number }[]
      }[]
      const created = drills.find((d) => d.name === name)!
      expect(created.steps[0].fret).toBe(0)
    } finally {
      await deleteSpiderwalkDrillByName(name)
    }
  })

  test('creating a drill through the real form saves it and lands back on the list', async ({
    page,
  }) => {
    const name = `E2E spiderwalk drill ${Date.now()}`
    try {
      await page.goto('/library/spiderwalk-drills/new')

      await page.locator('#drill-name').fill(name)
      await page.getByRole('button', { name: 'Añadir step' }).click()
      await expect(page.locator('.preview-container svg').first()).toBeVisible({
        timeout: 10_000,
      })

      await page.getByRole('button', { name: 'Guardar' }).click()

      await expect(page).toHaveURL(/\/library\/spiderwalk-drills$/)
      await expect(page.getByText(name)).toBeVisible()
    } finally {
      await deleteSpiderwalkDrillByName(name)
    }
  })
})
