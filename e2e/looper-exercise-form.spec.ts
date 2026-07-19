import { test, expect, type Page } from '@playwright/test'

// Real API calls, matching the helpers/api.ts convention — no direct
// exercise-delete endpoint exists, only archive (see helpers/api.ts).
const API_URL = process.env['API_URL'] ?? 'http://backend:3000'

async function createTestCategory(name: string): Promise<{ id: string; name: string }> {
  const res = await fetch(`${API_URL}/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, type: 'exercise' }),
  })
  return (await res.json()) as { id: string; name: string }
}

async function archiveCategoryAndExercises(categoryId: string): Promise<void> {
  const res = await fetch(`${API_URL}/exercises?categoryId=${categoryId}`)
  const exercises = (await res.json()) as { id: string }[]
  for (const ex of exercises) {
    await fetch(`${API_URL}/exercises/${ex.id}/archive`, { method: 'POST' }).catch(() => undefined)
  }
  await fetch(`${API_URL}/categories/${categoryId}/archive`, { method: 'POST' }).catch(
    () => undefined,
  )
}

async function fillBaseFields(page: Page, name: string, categoryName: string): Promise<void> {
  await page.locator('#field-name').fill(name)
  // p-rating: 5 star options, clicking the 3rd sets difficulty=3.
  await page.locator('#field-difficulty .p-rating-option').nth(2).click()
  await page.locator('#field-categories').click()
  await page
    .locator('li[role="treeitem"]', { hasText: categoryName })
    .locator('.p-tree-node-content')
    .click()
  await page.keyboard.press('Escape')
}

// Same CDK drag-drop driving technique as spiderwalk-drill-form.spec.ts —
// Angular CDK listens for pointer events, not native HTML5 Drag and Drop.
async function dragChip(page: Page, fromIndex: number, toIndex: number): Promise<void> {
  const chips = page.locator('.segment-chip:not(.segment-chip--add)')
  const from = (await chips.nth(fromIndex).boundingBox())!
  const to = (await chips.nth(toIndex).boundingBox())!

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
  await page.waitForTimeout(100)
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 })
  await page.mouse.up()
}

test.describe('Looper exercise form (issue #395, ADR-0051)', () => {
  test('creating a looper exercise with an uploaded file saves it and lands back on the list', async ({
    page,
  }) => {
    const name = `E2E looper ${Date.now()}`
    const categoryName = `E2E looper category ${Date.now()}`
    const category = await createTestCategory(categoryName)

    try {
      await page.goto('/exercises/new/looper')
      await fillBaseFields(page, name, categoryName)

      await page.locator('#looper-file').setInputFiles({
        name: 'riff.mp3',
        mimeType: 'audio/mpeg',
        buffer: Buffer.from('fake mp3 bytes'),
      })
      // Default media kind is 'video' — switch to 'audio' to match the .mp3.
      await page.getByRole('button', { name: 'Audio', exact: true }).click()

      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await page.getByRole('button', { name: 'Guardar' }).click()

      await expect(page).toHaveURL(/\/exercises$/)
      await expect(page.getByText(name)).toBeVisible()
    } finally {
      await archiveCategoryAndExercises(category.id)
    }
  })

  test('renders each Loop Segment as a compact chip with label/range and rep count', async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')
    await page.getByRole('button', { name: 'Añadir segmento' }).click()

    const label = await page.locator('.segment-chip__label').first().innerText()
    expect(label.replace(/\s+/g, ' ').trim()).toBe('0:00–0:10 · 3x')
  })

  test('clicking a chip selects it and shows its fields in the shared detail panel', async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir segmento' }).click()
    }
    // addSegment() auto-selects the newest segment.
    await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:20')

    await page.locator('.segment-chip:not(.segment-chip--add)').first().click()
    await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:00')
    await expect(page.locator('.segment-chip:not(.segment-chip--add)').first()).toHaveClass(
      /segment-chip--selected/,
    )

    // Re-clicking the already-selected chip is a no-op.
    await page.locator('.segment-chip:not(.segment-chip--add)').first().click()
    await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:00')
  })

  test('editing a field in the detail panel updates only the selected segment', async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')
    await page.getByRole('button', { name: 'Añadir segmento' }).click()
    await page.getByRole('button', { name: 'Añadir segmento' }).click()
    await page.locator('.segment-chip:not(.segment-chip--add)').first().click()

    await page.locator('#seg-label').fill('Estribillo')

    await expect(
      page.locator('.segment-chip:not(.segment-chip--add)').first().locator('.segment-chip__label'),
    ).toContainText('Estribillo')
    // The second segment's own label is untouched (still falls back to its time range).
    await expect(
      page.locator('.segment-chip:not(.segment-chip--add)').nth(1).locator('.segment-chip__label'),
    ).toContainText('0:10–0:20')
  })

  test('deleting the selected segment (via the panel) selects the segment now occupying its position', async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir segmento' }).click()
    }
    // Select the middle segment (start 0:10).
    await page.locator('.segment-chip:not(.segment-chip--add)').nth(1).click()
    await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:10')

    await page
      .locator('.segment-detail-panel')
      .getByRole('button', { name: 'Eliminar segmento' })
      .click()

    await expect(page.locator('.segment-chip:not(.segment-chip--add)')).toHaveCount(2)
    await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:20')
  })

  test('deleting a chip via its own × control does not disturb the current selection', async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Añadir segmento' }).click()
    }
    await page.locator('.segment-chip:not(.segment-chip--add)').first().click()

    await page
      .locator('.segment-chip:not(.segment-chip--add)')
      .nth(1)
      .locator('.segment-chip__remove')
      .click()

    await expect(page.locator('.segment-chip:not(.segment-chip--add)')).toHaveCount(1)
    await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:00')
  })

  test('reordering via drag keeps the detail panel on the same segment', async ({ page }) => {
    await page.goto('/exercises/new/looper')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir segmento' }).click()
    }
    await page.locator('.segment-chip:not(.segment-chip--add)').first().click() // start 0:00

    await dragChip(page, 0, 2)

    const labels = await page.locator('.segment-chip__label').allInnerTexts()
    const starts = labels.map((l) => /^(\d+:\d+)–/.exec(l.replace(/\s+/g, ''))![1])
    expect(starts).toEqual(['0:10', '0:20', '0:00'])

    // Panel still shows the segment we had selected (start 0:00), now at the last position.
    await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:00')
  })

  test('toggling "Bucle infinito" disables the repeat count field and shows ∞ on the chip', async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')
    await page.getByRole('button', { name: 'Añadir segmento' }).click()

    await page.locator('.repeat-row p-toggleswitch').click()

    await expect(page.locator('.segment-chip__label').first()).toContainText('∞')
    await expect(page.locator('.repeat-row p-inputnumber input')).toBeDisabled()
  })

  test('the chip grid always uses a column count that is a multiple of 4, at a narrow and a wide viewport', async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button', { name: 'Añadir segmento' }).click()
    }

    async function columnCount(): Promise<number> {
      const template = await page
        .locator('.segment-chip-list')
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

  test("switching Media Source origin clears the previous origin's own fields", async ({
    page,
  }) => {
    await page.goto('/exercises/new/looper')

    await page.getByRole('button', { name: 'URL externa', exact: true }).click()
    await page.locator('#looper-external-url').fill('https://example.com/riff.mp3')

    await page.getByRole('button', { name: 'YouTube', exact: true }).click()
    await expect(page.locator('#youtube-url')).toHaveValue('')

    await page.getByRole('button', { name: 'URL externa', exact: true }).click()
    await expect(page.locator('#looper-external-url')).toHaveValue('')
  })

  test('an invalid YouTube URL shows a validation error on blur', async ({ page }) => {
    await page.goto('/exercises/new/looper')

    await page.getByRole('button', { name: 'YouTube', exact: true }).click()
    await page.locator('#youtube-url').fill('https://vimeo.com/123')
    await page.locator('#youtube-url').blur()

    await expect(
      page.locator('span.error-text', { hasText: 'La URL de YouTube no es válida' }),
    ).toBeVisible()
  })

  test.describe('Media preview (issue #400, ADR-0052)', () => {
    async function stageFile(page: Page, kind: 'audio' | 'video' = 'audio'): Promise<void> {
      await page.locator('#looper-file').setInputFiles({
        name: kind === 'audio' ? 'riff.mp3' : 'riff.mp4',
        mimeType: kind === 'audio' ? 'audio/mpeg' : 'video/mp4',
        buffer: Buffer.from('fake media bytes'),
      })
      if (kind === 'audio') {
        await page.getByRole('button', { name: 'Audio', exact: true }).click()
      }
    }

    test('shows an empty-state message until a file is staged, then shows the player', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')

      await expect(page.getByText('Sube un fichero para ver el preview')).toBeVisible()
      await expect(page.locator('.preview-player-audio')).toHaveCount(0)

      await stageFile(page)

      await expect(page.getByText('Sube un fichero para ver el preview')).toHaveCount(0)
      await expect(page.locator('.preview-player-audio')).toHaveCount(1)
    })

    test('renders a video element for video kind and an audio element for audio kind', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')
      // Default media kind is 'video'.
      await stageFile(page, 'video')
      await expect(page.locator('video.preview-player')).toHaveCount(1)
      await expect(page.locator('.preview-player-audio')).toHaveCount(0)
    })

    test('the "Marcar" buttons are disabled until a segment is selected', async ({ page }) => {
      await page.goto('/exercises/new/looper')
      await stageFile(page)

      await expect(page.getByRole('button', { name: 'Marcar inicio aquí' })).toBeDisabled()
      await expect(page.getByRole('button', { name: 'Marcar fin aquí' })).toBeDisabled()

      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await expect(page.getByRole('button', { name: 'Marcar inicio aquí' })).toBeEnabled()
      await expect(page.getByRole('button', { name: 'Marcar fin aquí' })).toBeEnabled()
    })

    test('"Marcar inicio/fin aquí" write the current playback position into the selected segment', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')
      await stageFile(page)
      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await page
        .locator('.preview-player-audio')
        .evaluate((el: HTMLAudioElement) => (el.currentTime = 42))
      await page.getByRole('button', { name: 'Marcar inicio aquí' }).click()
      await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:42')

      await page
        .locator('.preview-player-audio')
        .evaluate((el: HTMLAudioElement) => (el.currentTime = 90))
      await page.getByRole('button', { name: 'Marcar fin aquí' }).click()
      await expect(page.locator('.segment-detail-panel').getByLabel('Fin')).toHaveValue('01:30')
    })

    test('marking an end at or before the current start is ignored, same as a manual edit', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')
      await stageFile(page)
      await page.getByRole('button', { name: 'Añadir segmento' }).click()
      // Default segment is start=0:00, end=0:10 — first capture a valid end (0:03).
      await page
        .locator('.preview-player-audio')
        .evaluate((el: HTMLAudioElement) => (el.currentTime = 3))
      await page.getByRole('button', { name: 'Marcar fin aquí' }).click()
      await expect(page.locator('.segment-detail-panel').getByLabel('Fin')).toHaveValue('00:03')

      // Capturing a position at/before the current start (0:00) must be ignored.
      await page
        .locator('.preview-player-audio')
        .evaluate((el: HTMLAudioElement) => (el.currentTime = 0))
      await page.getByRole('button', { name: 'Marcar fin aquí' }).click()

      await expect(page.locator('.segment-detail-panel').getByLabel('Fin')).toHaveValue('00:03')
    })

    test('selecting a different segment chip seeks the preview to its start', async ({ page }) => {
      await page.goto('/exercises/new/looper')
      await stageFile(page)
      for (let i = 0; i < 2; i++) {
        await page.getByRole('button', { name: 'Añadir segmento' }).click()
      }
      // Segment 0: start 0:00, Segment 1: start 0:10 (addSegment() continues from
      // the previous end) — Segment 1 is auto-selected as the newest one.

      await page.locator('.segment-chip:not(.segment-chip--add)').first().click() // selects segment 0
      const currentTime = await page
        .locator('.preview-player-audio')
        .evaluate((el: HTMLAudioElement) => el.currentTime)
      expect(currentTime).toBe(0)
    })
  })
})
