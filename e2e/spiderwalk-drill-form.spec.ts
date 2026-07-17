import { test, expect } from '@playwright/test'

// Real API calls, matching the helpers/api.ts convention, to clean up
// whatever the form creates through the UI (never depends on pre-existing rows).
const API_URL = process.env['API_URL'] ?? 'http://backend:3000'

async function deleteSpiderwalkDrillByName(name: string): Promise<void> {
  const res = await fetch(`${API_URL}/library/spiderwalk-drills?q=${encodeURIComponent(name)}`)
  const drills = (await res.json()) as { id: string; name: string }[]
  for (const drill of drills.filter((d) => d.name === name)) {
    await fetch(`${API_URL}/library/spiderwalk-drills/${drill.id}`, { method: 'DELETE' })
  }
}

test.describe('Spiderwalk drill form (issue #388, ADR-0050)', () => {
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
    await expect(page.getByText('Picado libre', { exact: true }).first()).toBeVisible()
    await expect(page.getByText(/library\.spiderwalk_drill/)).toHaveCount(0)
  })

  test('does not offer a duplicate-step action, only remove', async ({ page }) => {
    await page.goto('/library/spiderwalk-drills/new')

    await page.getByRole('button', { name: 'Añadir step' }).click()

    await expect(page.getByRole('button', { name: 'Duplicar step' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Eliminar step' })).toHaveCount(1)
  })

  test('finger, fret and string number inputs are distinct, non-overlapping boxes', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const row = page.locator('.step-row').first()
    const fingerBox = (await row.locator('p-inputnumber').nth(0).boundingBox())!
    const fretBox = (await row.locator('p-inputnumber').nth(1).boundingBox())!
    const stringBox = (await row.locator('p-inputnumber').nth(2).boundingBox())!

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
      .locator('.step-row')
      .first()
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

    const input = page.locator('.step-row').first().locator('p-inputnumber').nth(1).locator('input')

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

  test('lays out steps in a responsive grid: 4 columns on wide desktop (one 4/4 compás per row), 1 on narrow screens', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }

    const rows = page.locator('.step-row')
    const boxes = await Promise.all([0, 1, 2, 3].map((i) => rows.nth(i).boundingBox()))
    const [box1, box2, box3, box4] = boxes.map((b) => b!)
    // Same grid row (same y), side by side (increasing x) — 4 columns, one
    // per beat of a 4/4 bar — and none overflow past the next one's start
    // (the min-width: auto default on grid items used to make each row
    // wider than its column, overlapping the next one instead of fitting).
    expect(Math.abs(box1.y - box2.y)).toBeLessThan(2)
    expect(Math.abs(box2.y - box3.y)).toBeLessThan(2)
    expect(Math.abs(box3.y - box4.y)).toBeLessThan(2)
    expect(box2.x).toBeGreaterThanOrEqual(box1.x + box1.width)
    expect(box3.x).toBeGreaterThanOrEqual(box2.x + box2.width)
    expect(box4.x).toBeGreaterThanOrEqual(box3.x + box3.width)

    await page.setViewportSize({ width: 480, height: 1000 })
    await page.waitForTimeout(200)
    const narrowBox1 = (await rows.nth(0).boundingBox())!
    const narrowBox2 = (await rows.nth(1).boundingBox())!
    // Stacked — same x, different y — collapses to 1 column on narrow screens.
    expect(Math.abs(narrowBox1.x - narrowBox2.x)).toBeLessThan(2)
    expect(narrowBox2.y).toBeGreaterThan(narrowBox1.y)
  })

  test('step cards stay a fixed, comfortable width instead of stretching on a wide screen', async ({
    page,
  }) => {
    // Regression check: grid-template-columns used repeat(N, 1fr), which
    // stretches each card to fill whatever space is left over. On a
    // contentWidth="fluid" page (needed so 4 cards actually fit) that meant
    // cards — and the Técnica select at width: 100% inside them — ballooned
    // far past what their content needs on a wide monitor, instead of
    // staying a fixed, comfortable size with the leftover space just left
    // empty.
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })

    const row = page.locator('.step-row').first()
    const select = row.locator('.step-technique-select')

    expect((await row.boundingBox())!.width).toBeLessThanOrEqual(300)
    expect((await select.boundingBox())!.width).toBeLessThanOrEqual(280)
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

  test('the step list scrolls internally instead of growing the page indefinitely', async ({
    page,
  }) => {
    // A tall viewport keeps "Añadir step" in view across all 12 clicks —
    // otherwise Playwright's own auto-scroll-into-view (needed on a short
    // viewport as the button moves down the growing page) can interleave
    // with AlphaTab's debounced re-render closely enough to occasionally
    // leave the preview blank. Real usage isn't affected — this is purely
    // about giving rapid synthetic clicks + AlphaTab's Worker-based layout
    // enough breathing room, same as the wide-viewport tests below.
    await page.setViewportSize({ width: 1280, height: 1400 })
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 12; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })

    const list = page.locator('.step-list')
    const info = await list.evaluate((el) => ({
      overflowY: getComputedStyle(el).overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }))

    expect(info.overflowY).toBe('auto')
    expect(info.scrollHeight).toBeGreaterThan(info.clientHeight)
    // The preview and the "Añadir step"/"Guardar" actions stay reachable
    // without scrolling past a tall step list — only the list itself scrolls.
    await expect(page.getByRole('button', { name: 'Añadir step' })).toBeInViewport()
  })

  test('each step shows its number fields and the technique select on separate lines', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const row = page.locator('.step-row').first()
    const fretBox = (await row.locator('p-inputnumber').nth(1).boundingBox())!
    const techniqueBox = (await row.locator('p-select').boundingBox())!

    expect(techniqueBox.y).toBeGreaterThan(fretBox.y + fretBox.height)
  })

  test('splits a pattern longer than 4 steps into multiple 4/4 bars in the preview', async ({
    page,
  }) => {
    // See the viewport comment above ("scrolls internally" test) — same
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
    // Regression check: onStepFieldChange used to write the raw (onInput)
    // value straight into the steps signal with no clamping. PrimeNG only
    // visually corrects an out-of-range value back to min/max on blur — it
    // doesn't re-fire (onInput) for that correction — so typing e.g. "99"
    // and saving immediately (no blur in between, e.g. clicking Guardar
    // right after typing) used to persist the raw out-of-range value.
    const name = `E2E spiderwalk fret clamp ${Date.now()}`
    try {
      await page.goto('/library/spiderwalk-drills/new')
      await page.locator('#drill-name').fill(name)
      await page.getByRole('button', { name: 'Añadir step' }).click()

      const fretInput = page
        .locator('.step-row')
        .first()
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
        .locator('.step-row')
        .first()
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
