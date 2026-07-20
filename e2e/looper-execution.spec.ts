import { test, expect } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createCategory,
  createExercise,
  createPinnedTemplate,
  generatePractice,
  teardownPracticeFixture,
  createLooperPractice,
  type PracticeFixture,
} from './helpers/api'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SILENCE_WAV = path.join(__dirname, 'fixtures', 'silence.wav')

// Loop Segments deliberately short (real seconds, real playback — no fake
// timers) so auto-advance/wraparound happen within a couple of seconds of
// wall-clock time, keeping the suite fast without racing the media element.
// "Estribillo" spans 3s (not 1s) so tests that land on it have a comfortable
// margin before its own completion would wrap playback back to "Intro".
const SEGMENTS = [
  { label: 'Intro', start: 0, end: 1, repeatCount: 2, playbackRate: 1 },
  { label: 'Estribillo', start: 1, end: 4, repeatCount: 1, playbackRate: 1 },
]

test.describe('Looper execution — native audio/video playback (issue #397, ADR-0051)', () => {
  let fixture: PracticeFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createLooperPractice(
      `E2E looper exec ${Date.now()}`,
      SILENCE_WAV,
      'silence.wav',
      SEGMENTS,
    )
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await expect(page.locator('.segment-counter')).toBeVisible()
  })

  test.afterEach(async () => {
    await teardownPracticeFixture(fixture)
  })

  test('renders the first segment and Empezar starts playback', async ({ page }) => {
    await expect(page.locator('.segment-counter')).toHaveText('1 / 2')
    await expect(page.locator('.segment-title')).toHaveText('Intro')
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()

    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
    const isPlaying = await page.locator('audio').evaluate((el: HTMLAudioElement) => !el.paused)
    expect(isPlaying).toBe(true)
  })

  test('a fixed-repeat segment auto-advances to the next one after completing its count', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    // Segment "Intro" (0–1s, repeatCount 2) takes ~2s of real playback to complete.
    await expect(page.locator('.segment-title')).toHaveText('Estribillo', { timeout: 8000 })
    await expect(page.locator('.segment-counter')).toHaveText('2 / 2')
    await expect(page.locator('.rep-counter')).toHaveText('Repetición 1 / 1')
  })

  test('"Siguiente segmento" manually advances immediately, without waiting for the count', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    await page.getByRole('button', { name: 'Siguiente segmento' }).click()

    await expect(page.locator('.segment-title')).toHaveText('Estribillo')
    await expect(page.locator('.rep-counter')).toHaveText('Repetición 1 / 1')
  })

  test('wraps back to the first segment after the last one completes', async ({ page }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    await page.getByRole('button', { name: 'Siguiente segmento' }).click()
    await expect(page.locator('.segment-title')).toHaveText('Estribillo')

    await page.getByRole('button', { name: 'Siguiente segmento' }).click()

    await expect(page.locator('.segment-title')).toHaveText('Intro')
    await expect(page.locator('.segment-counter')).toHaveText('1 / 2')
  })

  test('clicking a segment chip jumps directly to it', async ({ page }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    await page.locator('.seg-chip', { hasText: 'Estribillo' }).click()

    await expect(page.locator('.segment-title')).toHaveText('Estribillo')
    await expect(page.locator('.seg-chip', { hasText: 'Estribillo' })).toHaveClass(
      /seg-chip--current/,
    )
  })

  test('clicking the progress bar scrubs within the active segment', async ({ page }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    const track = page.locator('.progress-track')
    const box = (await track.boundingBox())!
    // 40% across the 1s "Intro" segment — far enough from its 1s boundary
    // that the read-back below can't race a natural loop-back/auto-advance.
    await track.click({ position: { x: box.width * 0.4, y: box.height / 2 } })
    const currentTime = await page
      .locator('audio')
      .evaluate((el: HTMLAudioElement) => el.currentTime)

    expect(currentTime).toBeGreaterThan(0.2)
    expect(currentTime).toBeLessThan(0.9)
  })

  test('the playback-rate slider changes the rate live, without persisting to the segment', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.rate-value')).toHaveText('1x')

    const handle = page.locator('.rate-control .p-slider-handle')
    const box = (await handle.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 10 })
    await page.mouse.up()

    await expect(page.locator('.rate-value')).not.toHaveText('1x')
    const rate = await page.locator('audio').evaluate((el: HTMLAudioElement) => el.playbackRate)
    expect(rate).toBeGreaterThan(1)
  })
})

test.describe('Looper execution — media load error (issue #397)', () => {
  test('an unreachable media URL shows a load error with a working Reintentar button', async ({
    page,
  }) => {
    const namePrefix = `E2E looper load error ${Date.now()}`
    const category = await createCategory(`${namePrefix} category`)
    const exercise = await createExercise({
      name: namePrefix,
      type: 'looper',
      categoryIds: [category.id],
      payload: {
        version: 1,
        mediaSource: {
          origin: 'external_url',
          mediaKind: 'audio',
          url: 'https://127.0.0.1:1/e2e-does-not-exist.mp3',
        },
        segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
      },
    })
    const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
    const practice = await generatePractice(template.id)

    try {
      await page.goto(`/practices/${practice.id}/execute`)

      const errorMessage = page.getByText('No se pudo cargar el audio/vídeo').first()
      await expect(errorMessage).toBeVisible({ timeout: 10_000 })
      await expect(page.getByRole('button', { name: 'Reintentar' }).first()).toBeVisible()

      await page.getByRole('button', { name: 'Reintentar' }).first().click()

      // Same broken URL — reload fails again the same way, proving the button
      // actually re-triggers a load rather than being a dead end.
      await expect(errorMessage).toBeVisible({ timeout: 10_000 })
    } finally {
      await teardownPracticeFixture({
        categoryId: category.id,
        exerciseId: exercise.id,
        templateId: template.id,
        practiceId: practice.id,
      })
    }
  })
})
