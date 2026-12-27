import { test, expect, type Page } from '@playwright/test'

// Real API calls, matching the helpers/api.ts convention — no direct
// exercise-delete endpoint exists, only archive (see helpers/api.ts).
const API_URL = process.env['API_URL'] ?? 'http://e2e-backend:3000'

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

async function createTestExercise(input: {
  name: string
  categoryId: string
  payload: Record<string, unknown>
}): Promise<{ id: string }> {
  const res = await fetch(`${API_URL}/exercises`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: input.name,
      type: 'looper',
      categoryIds: [input.categoryId],
      difficulty: 3,
      payload: input.payload,
    }),
  })
  return (await res.json()) as { id: string }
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
  // A small initial move is required to cross Angular CDK's own drag-start
  // threshold before jumping toward the target — without it, an occasional
  // run has the big first move land before CDK has registered the pointer
  // as "dragging" yet, so the whole gesture gets swallowed as a click and
  // the reorder silently never happens (observed flake: order stays
  // unchanged instead of moving the dragged chip to its new position).
  await page.mouse.move(from.x + from.width / 2 + 5, from.y + from.height / 2 + 5)
  await page.waitForTimeout(50)
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
  await page.waitForTimeout(100)
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 })
  await page.waitForTimeout(50)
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

    // Retried: the drop repaints the chips a moment after the mouse is released.
    await expect(page.locator('.segment-chip__label')).toHaveText([
      /^\s*0:10\s*–/,
      /^\s*0:20\s*–/,
      /^\s*0:00\s*–/,
    ])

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

  test('an invalid YouTube URL shows a validation error on blur and blocks Guardar', async ({
    page,
  }) => {
    const name = `E2E looper invalid youtube ${Date.now()}`
    const categoryName = `E2E looper category ${Date.now()}`
    const category = await createTestCategory(categoryName)

    try {
      await page.goto('/exercises/new/looper')
      await fillBaseFields(page, name, categoryName)
      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await page.getByRole('button', { name: 'YouTube', exact: true }).click()
      await page.locator('#youtube-url').fill('https://vimeo.com/123')
      await page.locator('#youtube-url').blur()

      await expect(
        page.locator('span.error-text', { hasText: 'La URL de YouTube no es válida' }),
      ).toBeVisible()
      // Every other field is valid — only the malformed YouTube URL keeps Guardar disabled.
      await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    } finally {
      await archiveCategoryAndExercises(category.id)
    }
  })

  test('creating a looper exercise with an external_url origin saves it', async ({ page }) => {
    const name = `E2E looper external url ${Date.now()}`
    const categoryName = `E2E looper category ${Date.now()}`
    const category = await createTestCategory(categoryName)

    try {
      await page.goto('/exercises/new/looper')
      await fillBaseFields(page, name, categoryName)

      await page.getByRole('button', { name: 'URL externa', exact: true }).click()
      // Unlike 'youtube', 'external_url' still shows the audio/video media-kind picker.
      await expect(page.getByRole('button', { name: 'Audio', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Vídeo', exact: true })).toBeVisible()

      await page.locator('#looper-external-url').fill('https://mi-servidor.local/riff.mp4')
      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await page.getByRole('button', { name: 'Guardar' }).click()

      await expect(page).toHaveURL(/\/exercises$/)
      await expect(page.getByText(name)).toBeVisible()
    } finally {
      await archiveCategoryAndExercises(category.id)
    }
  })

  test('an external_url that is not a well-formed http(s) URL blocks Guardar', async ({ page }) => {
    const name = `E2E looper invalid external url ${Date.now()}`
    const categoryName = `E2E looper category ${Date.now()}`
    const category = await createTestCategory(categoryName)

    try {
      await page.goto('/exercises/new/looper')
      await fillBaseFields(page, name, categoryName)
      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await page.getByRole('button', { name: 'URL externa', exact: true }).click()
      await page.locator('#looper-external-url').fill('not-a-url')

      // Every other field is valid — only the malformed external URL keeps Guardar disabled.
      await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    } finally {
      await archiveCategoryAndExercises(category.id)
    }
  })

  test('youtube origin hides the media-kind picker (always video)', async ({ page }) => {
    await page.goto('/exercises/new/looper')

    await page.getByRole('button', { name: 'YouTube', exact: true }).click()

    await expect(page.getByRole('button', { name: 'Audio', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Vídeo', exact: true })).toHaveCount(0)
  })

  test('editing an existing external_url looper exercise reloads its URL and segments', async ({
    page,
  }) => {
    const name = `E2E looper edit external url ${Date.now()}`
    const categoryName = `E2E looper category ${Date.now()}`
    const category = await createTestCategory(categoryName)

    try {
      const exercise = await createTestExercise({
        name,
        categoryId: category.id,
        payload: {
          version: 1,
          mediaSource: {
            origin: 'external_url',
            mediaKind: 'audio',
            url: 'https://mi-servidor.local/riff.mp3',
          },
          segments: [{ label: 'Estribillo', start: 5, end: 15, repeatCount: 2, playbackRate: 1 }],
        },
      })

      await page.goto(`/exercises/${exercise.id}/edit`)

      await expect(page.getByRole('button', { name: 'URL externa', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(page.locator('#looper-external-url')).toHaveValue(
        'https://mi-servidor.local/riff.mp3',
      )
      await expect(page.getByRole('button', { name: 'Audio', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(page.locator('.segment-chip__label')).toContainText('Estribillo')

      // Loop Segment editor keeps working unchanged: adding a segment and saving succeeds.
      await page.getByRole('button', { name: 'Añadir segmento' }).click()
      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page).toHaveURL(/\/exercises$/)
    } finally {
      await archiveCategoryAndExercises(category.id)
    }
  })

  test('editing an existing youtube looper exercise reloads its URL and segments', async ({
    page,
  }) => {
    const name = `E2E looper edit youtube ${Date.now()}`
    const categoryName = `E2E looper category ${Date.now()}`
    const category = await createTestCategory(categoryName)

    try {
      const exercise = await createTestExercise({
        name,
        categoryId: category.id,
        payload: {
          version: 1,
          mediaSource: {
            origin: 'youtube',
            mediaKind: 'video',
            url: 'https://youtu.be/dQw4w9WgXcQ',
          },
          segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
        },
      })

      await page.goto(`/exercises/${exercise.id}/edit`)

      await expect(page.getByRole('button', { name: 'YouTube', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(page.locator('#youtube-url')).toHaveValue('https://youtu.be/dQw4w9WgXcQ')
      await expect(page.getByRole('button', { name: 'Audio', exact: true })).toHaveCount(0)

      await page.getByRole('button', { name: 'Añadir segmento' }).click()
      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page).toHaveURL(/\/exercises$/)
    } finally {
      await archiveCategoryAndExercises(category.id)
    }
  })

  const YOUTUBE_URL_FORMATS: Array<{ shape: string; url: string }> = [
    { shape: 'watch?v=', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    { shape: 'youtu.be/', url: 'https://youtu.be/dQw4w9WgXcQ' },
    { shape: 'embed/', url: 'https://www.youtube.com/embed/dQw4w9WgXcQ' },
    { shape: 'shorts/', url: 'https://www.youtube.com/shorts/dQw4w9WgXcQ' },
  ]

  for (const { shape, url } of YOUTUBE_URL_FORMATS) {
    test(`creating a looper exercise with a youtube origin accepts the "${shape}" URL format`, async ({
      page,
    }) => {
      const name = `E2E looper youtube ${shape.replace(/[^a-z0-9]/gi, '')} ${Date.now()}`
      const categoryName = `E2E looper category ${Date.now()}`
      const category = await createTestCategory(categoryName)

      try {
        await page.goto('/exercises/new/looper')
        await fillBaseFields(page, name, categoryName)

        await page.getByRole('button', { name: 'YouTube', exact: true }).click()
        await page.locator('#youtube-url').fill(url)
        await page.locator('#youtube-url').blur()
        await expect(
          page.locator('span.error-text', { hasText: 'La URL de YouTube no es válida' }),
        ).toHaveCount(0)

        await page.getByRole('button', { name: 'Añadir segmento' }).click()
        await page.getByRole('button', { name: 'Guardar' }).click()

        await expect(page).toHaveURL(/\/exercises$/)
        await expect(page.getByText(name)).toBeVisible()
      } finally {
        await archiveCategoryAndExercises(category.id)
      }
    })
  }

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

  test.describe('Media preview — external_url origin (ADR-0052 follow-up)', () => {
    test('shows an empty-state message until a URL is entered, then shows the native player', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')
      await page.getByRole('button', { name: 'URL externa', exact: true }).click()

      await expect(page.getByText('Introduce una URL para ver el preview')).toBeVisible()
      await expect(page.locator('.preview-player-audio')).toHaveCount(0)

      await page.getByRole('button', { name: 'Audio', exact: true }).click()
      await page.locator('#looper-external-url').fill('https://example.com/riff.mp3')

      await expect(page.getByText('Introduce una URL para ver el preview')).toHaveCount(0)
      await expect(page.locator('.preview-player-audio')).toHaveCount(1)
    })

    test('"Marcar inicio/fin aquí" write the current playback position, same as uploaded', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')
      await page.getByRole('button', { name: 'URL externa', exact: true }).click()
      await page.getByRole('button', { name: 'Audio', exact: true }).click()
      await page.locator('#looper-external-url').fill('https://example.com/riff.mp3')
      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await page
        .locator('.preview-player-audio')
        .evaluate((el: HTMLAudioElement) => (el.currentTime = 15))
      await page.getByRole('button', { name: 'Marcar inicio aquí' }).click()

      await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:15')
    })
  })

  test.describe('Media preview — youtube origin (ADR-0052 follow-up)', () => {
    test.describe.configure({ timeout: 60_000 })

    test('shows an empty-state message until a valid URL is entered, then embeds the real IFrame player', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')
      await page.getByRole('button', { name: 'YouTube', exact: true }).click()

      await expect(page.getByText('Introduce una URL de YouTube para ver el preview')).toBeVisible()

      await page.locator('#youtube-url').fill('https://youtu.be/dQw4w9WgXcQ')
      await page.locator('#youtube-url').blur()

      await expect(page.getByText('Introduce una URL de YouTube para ver el preview')).toHaveCount(
        0,
      )
      // YT.Player() replaces the container div with an <iframe> inheriting its class.
      await expect(page.locator('iframe.preview-player')).toBeVisible({ timeout: 30_000 })
    })

    test('the video keeps a real 16:9 aspect ratio and stays centered, not stretched/shifted', async ({
      page,
    }) => {
      // Regression guard: new YT.Player() replaces the div with an <iframe>
      // carrying YouTube's own raw 640×360 default, which Angular's scoped
      // CSS can't touch (it lacks the _ngcontent attribute view encapsulation
      // relies on) — without ::ng-deep + an aspect-ratio-locked wrapper, the
      // iframe stayed at its raw size while stretching, leaving the video
      // content shifted to one side instead of centered.
      await page.goto('/exercises/new/looper')
      await page.getByRole('button', { name: 'YouTube', exact: true }).click()
      await page.locator('#youtube-url').fill('https://youtu.be/dQw4w9WgXcQ')
      await page.locator('#youtube-url').blur()
      await expect(page.locator('iframe.preview-player')).toBeVisible({ timeout: 30_000 })

      const iframeBox = (await page.locator('iframe.preview-player').boundingBox())!
      const frameBox = (await page.locator('.preview-frame').boundingBox())!

      expect(iframeBox.width / iframeBox.height).toBeCloseTo(16 / 9, 1)
      const leftGap = iframeBox.x - frameBox.x
      const rightGap = frameBox.x + frameBox.width - (iframeBox.x + iframeBox.width)
      expect(Math.abs(leftGap - rightGap)).toBeLessThan(2)
    })

    test('the "Marcar" buttons are disabled until a segment is selected', async ({ page }) => {
      await page.goto('/exercises/new/looper')
      await page.getByRole('button', { name: 'YouTube', exact: true }).click()
      await page.locator('#youtube-url').fill('https://youtu.be/dQw4w9WgXcQ')
      await page.locator('#youtube-url').blur()
      await expect(page.locator('iframe.preview-player')).toBeVisible({ timeout: 30_000 })

      await expect(page.getByRole('button', { name: 'Marcar inicio aquí' })).toBeDisabled()

      await page.getByRole('button', { name: 'Añadir segmento' }).click()

      await expect(page.getByRole('button', { name: 'Marcar inicio aquí' })).toBeEnabled()
    })

    test('selecting a segment chip seeks the real player, and "Marcar" captures that position back', async ({
      page,
    }) => {
      await page.goto('/exercises/new/looper')
      await page.getByRole('button', { name: 'YouTube', exact: true }).click()
      await page.locator('#youtube-url').fill('https://youtu.be/dQw4w9WgXcQ')
      await page.locator('#youtube-url').blur()
      await expect(page.locator('iframe.preview-player')).toBeVisible({ timeout: 30_000 })
      // Real IFrame widget needs a brief moment to finish its own handshake
      // before seekTo()/getCurrentTime() are reliable (same as looper-execution-youtube.spec.ts).
      await page.waitForTimeout(1500)

      for (let i = 0; i < 2; i++) {
        await page.getByRole('button', { name: 'Añadir segmento' }).click()
      }
      // Segment 0: start 0:00, Segment 1: start 0:10. addSegment() auto-selects
      // via a direct signal set (not selectSegment()), so it does NOT itself seek
      // the preview — explicitly click chip 0 then chip 1 to force a real
      // selectSegment(1) call (re-clicking an already-selected chip is a no-op).
      await page.locator('.segment-chip:not(.segment-chip--add)').first().click() // selects segment 0
      await page.waitForTimeout(300)
      await page.locator('.segment-chip:not(.segment-chip--add)').nth(1).click() // selects segment 1 -> seeks real player to 10s
      // Real seek is a network round-trip to the IFrame — give it a moment to land
      // before reading the position back, same as looper-execution-youtube.spec.ts.
      await page.waitForTimeout(1000)

      await page.getByRole('button', { name: 'Marcar inicio aquí' }).click()

      await expect(page.locator('.segment-detail-panel').getByLabel('Inicio')).toHaveValue('00:10')
    })
  })
})
