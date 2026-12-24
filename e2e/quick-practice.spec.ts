import { test, expect } from '@playwright/test'
import { createQuickPracticeExercise, teardownQuickPracticeExercise } from './helpers/api'

// Quick Practice (issue #492, ADR-0067) is the one feature in this app that
// can safely drive a Practice all the way to completion in E2E: unlike every
// other exercise-type fixture (see helpers/api.ts's note on why there is no
// startPractice()/completePractice() helper), a Quick Practice is created
// already in_progress and is deliberately exempt from the "only one active
// Practice" rule — so it can never collide with a developer's own real,
// concurrent session on this shared E2E stack.
test.describe('Quick Practice (issue #492, ADR-0067)', () => {
  test('launches from /practices/quick, auto-starts on arrival (no second Empezar, no Saltar), completes with a rating, and auto-returns with no Finalizar step', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E quick practice ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      await expect(dialog.getByText('¿Cuánto quieres practicar?')).toBeVisible()
      await expect(dialog.getByText(fixture.exerciseName)).toBeVisible()
      await dialog.getByRole('button', { name: '5 min', exact: true }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)
      await expect(page.locator('.exercise-shell__title')).toHaveText(fixture.exerciseName)

      // ADR-0067: the dialog's own "Empezar" already was the moment of
      // intent to start — the exercise auto-starts on arrival, so Terminar
      // is visible immediately and there's no second "Empezar" to click.
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Empezar' })).toHaveCount(0)

      // ADR-0067: no Saltar either — Terminar (which leads to a rating) is
      // the only way to end a Quick Practice's one exercise.
      await expect(page.getByRole('button', { name: 'Saltar' })).toHaveCount(0)

      // ADR-0067: the practice-level "abandon early" controls (Finalizar /
      // Completar práctica) must never appear for a Quick Practice — only
      // one exercise exists, so there is nothing to abandon early into.
      await expect(page.getByRole('button', { name: 'Finalizar' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Completar práctica' })).toHaveCount(0)

      // A 5-minute preset is 'timed' — the countdown shows normally, same
      // as any Template-generated exercise.
      await expect(page.locator('.exercise-shell__timer')).toBeVisible()

      await page.getByRole('button', { name: 'Terminar' }).click()
      await page.locator('.star-btn[aria-label="5"]').click()
      await page.getByRole('button', { name: 'Hecho' }).click()

      // registerExecution() auto-completes the Practice (no rating dialog,
      // no manual Finalizar) and returns straight to the listing.
      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('an indefinite duration shows no countdown and no Saltar, and completes via Terminar', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E quick practice indefinite ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Sin límite' }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)
      await expect(page.locator('.exercise-shell__title')).toHaveText(fixture.exerciseName)

      // ADR-0067: 'indefinite' shows no countdown at all, and — like every
      // Quick Practice exercise, timed or not — auto-started with no Saltar.
      await expect(page.locator('.exercise-shell__timer')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Saltar' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()

      await page.getByRole('button', { name: 'Terminar' }).click()
      await page.locator('.star-btn[aria-label="4"]').click()
      await page.getByRole('button', { name: 'Hecho' }).click()

      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('the "Practicar ahora" tooltip stays on one line, not a vertical single-letter stack, when squeezed near the viewport edge', async ({
    page,
  }) => {
    // Bug report: the tooltip on the rightmost row action (closest to the
    // viewport edge) rendered as a tall single-column stack of individual
    // letters instead of "Practicar ahora" on one line. Root cause:
    // PrimeNG's Tooltip computes an explicit pixel width for the overlay
    // based on available space near the target; when that squeezes below
    // the text's natural width, `.p-tooltip-text`'s default `white-space`
    // lets it wrap — repeatedly, since even a single word doesn't fit,
    // it wraps at nearly every character. `document.body.style.zoom`
    // reproduces the squeeze deterministically in a headless run (a
    // narrower real viewport, high page zoom, or just being the last
    // action in a full-width row can all trigger the same underlying
    // squeeze in a real browser).
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E tooltip squeeze ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()

      await page.evaluate(() => {
        document.body.style.zoom = '2'
      })

      await row.getByRole('button', { name: 'Practicar ahora' }).hover()
      const tooltip = page.locator('.p-tooltip').first()
      await expect(tooltip).toBeVisible()

      const box = await tooltip.boundingBox()
      // A single line of this text is ~35-40px tall unzoomed — the
      // bounding box reflects on-screen (zoomed) pixels, so ~2x that at
      // zoom:2. A vertical letter-per-line stack (the bug) comes out
      // several hundred px tall regardless — nowhere near this threshold.
      expect(box!.height).toBeLessThan(150)
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('"Personalizado" shows its full label, and selecting it reveals the shared duration-stepper component', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E custom duration ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      const customOption = dialog.getByRole('button', { name: 'Personalizado' })
      await expect(customOption).toBeVisible()
      // Not just present in the DOM — actually rendered in full, not
      // clipped by overflow:hidden because flex-shrink squeezed it below
      // its own text's natural width (scrollWidth would exceed clientWidth).
      const overflowing = await customOption.evaluate((el) => el.scrollWidth > el.clientWidth + 1)
      expect(overflowing).toBe(false)

      await customOption.click()

      // The shared app-duration-stepper-input from the component library
      // (frontend/src/app/infrastructure/shared/), not a generic PrimeNG
      // number input reinvented locally for this one dialog.
      await expect(dialog.locator('app-duration-stepper-input')).toBeVisible()
      await expect(dialog.locator('p-inputnumber')).toHaveCount(0)
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('enabling the Pre-Start Countdown in the duration dialog shows the countdown overlay automatically on arrival', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E prestart countdown ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      const countdownToggleRow = dialog.locator('.countdown-toggle-row')
      // Off by default — no Template to inherit a value from, and no field
      // rendered until the toggle is switched on.
      await expect(
        countdownToggleRow.getByText('Activar cuenta atrás antes de empezar'),
      ).toBeVisible()
      await expect(dialog.locator('p-inputnumber')).toHaveCount(0)

      // ADR-0062: p-toggleswitch must not be wrapped in a native <label> —
      // native label→control click-forwarding plus the switch's own click
      // listener double-fire on the same click and cancel out. Clicking the
      // row's own text (not the switch itself) exercises exactly that seam.
      await countdownToggleRow.getByText('Activar cuenta atrás antes de empezar').click()
      const countdownInput = dialog.locator('p-inputnumber input')
      await expect(countdownInput).toBeVisible()
      await countdownInput.fill('2')
      await dialog.getByRole('button', { name: '5 min', exact: true }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)

      // ADR-0067: no second "Empezar" click on this page — auto-starts on
      // arrival, so the overlay shows up on its own.
      const overlay = page.locator('.start-countdown-overlay')
      await expect(overlay).toBeVisible()
      await expect(overlay.locator('.start-countdown-overlay__number')).toBeVisible()
      await expect(overlay).toHaveCount(0, { timeout: 5000 })
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()

      // Drive it to completion — teardown needs the Exercise free of any
      // pending PlannedExercise before it can archive it.
      await page.getByRole('button', { name: 'Terminar' }).click()
      await page.locator('.star-btn[aria-label="5"]').click()
      await page.getByRole('button', { name: 'Hecho' }).click()
      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('"Ver" opens the exercise inline, without changing the URL or offering variation actions', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E view detail ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await row.getByRole('button', { name: 'Ver detalle' }).click()

      // Bug report: this used to navigate to /exercises/:id/edit — pressing
      // the browser's back button from there landed on /exercises (the
      // library page) instead of back on /practices/quick, since the edit
      // page's own URL was the only "back" the browser had recorded here.
      await expect(page).toHaveURL(/\/practices\/quick$/)
      await expect(page.locator('app-exercise-detail')).toBeVisible()
      await expect(page.locator('.detail-title')).toHaveText(fixture.exerciseName)

      // ADR-0067: Quick Practice always practices the base Exercise, never
      // offers picking a Variation — no button to create/edit/archive one.
      await expect(page.getByRole('button', { name: 'Nueva variación' })).toHaveCount(0)
      await expect(page.getByText('Variaciones')).toHaveCount(0)

      // Bug report: the attachment panel's "Subir archivo" button stayed
      // active here — [readOnly]="true" must hide it too (and any delete
      // button on existing attachments), since this is a look-don't-touch
      // view, not a management screen ("no se tiene que poder hacer ningun
      // cambio, ni subir archivo ni nada").
      await expect(page.getByRole('heading', { name: 'Archivos adjuntos' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Subir archivo' })).toHaveCount(0)
      await expect(page.locator('input[type="file"]')).toHaveCount(0)

      await page.getByRole('button', { name: 'Cerrar' }).click()
      await expect(page.locator('app-exercise-detail')).toHaveCount(0)
      await expect(row).toBeVisible()
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('filtering by type keeps a matching exercise visible and Play still works on it (issue #493)', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E filter type ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()

      // createQuickPracticeExercise always creates a 'free' exercise — the
      // "Libre" type chip must keep it visible (AND-combines with any other
      // active filter, none here) instead of hiding it.
      await page.getByRole('button', { name: 'Libre' }).click()
      await expect(row).toBeVisible()

      await row.getByRole('button', { name: 'Practicar ahora' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByText('¿Cuánto quieres practicar?')).toBeVisible()
      await expect(dialog.getByText(fixture.exerciseName)).toBeVisible()
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('the grid/list view toggle switches between app-row-card and app-grid-card (issue #493)', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E grid view ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()

      await page.getByRole('button', { name: 'Ver en cuadrícula' }).click()

      const card = page.locator('app-grid-card', { hasText: fixture.exerciseName })
      await expect(card).toBeVisible()
      await expect(row).toHaveCount(0)

      await page.getByRole('button', { name: 'Ver en lista' }).click()
      await expect(row).toBeVisible()
      await expect(card).toHaveCount(0)
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('"Limpiar filtros" resets the category/difficulty/type/favorites filters and the search query (issue #493)', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E clear filters ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()

      // A type that does not match the 'free' fixture — combined with the
      // search query, both must be lifted by "Limpiar filtros" for the row
      // to reappear.
      await page.getByRole('button', { name: 'Rasgueo' }).click()
      await page.locator('.index-shell__search-input').fill(fixture.exerciseName)
      await expect(row).toHaveCount(0)

      await page.getByRole('button', { name: 'Limpiar filtros' }).click()
      await expect(row).toBeVisible()
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })
})
