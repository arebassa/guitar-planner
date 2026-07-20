import { test, expect } from '@playwright/test'
import {
  createCategory,
  createExercise,
  createPinnedTemplate,
  generatePractice,
  teardownPracticeFixture,
  type PracticeFixture,
} from './helpers/api'

// Real network dependency on youtube.com (unlike the rest of the suite,
// which is 100% self-contained against the local dev stack) — deliberate,
// per issue #398's acceptance criteria and ADR-0048. "dQw4w9WgXcQ" (Rick
// Astley — Never Gonna Give You Up) is used across countless real-world test
// suites for exactly this reason: a long-lived, always-embeddable public
// video ID that isn't going away.
const STABLE_VIDEO_URL = 'https://youtu.be/dQw4w9WgXcQ'

// Real IFrame API load + buffering can take a few seconds, especially
// headless/CI — longer segments and timeouts than the native media specs.
const SEGMENTS = [
  { label: 'Intro', start: 0, end: 2, repeatCount: 2, playbackRate: 1 },
  { label: 'Estribillo', start: 2, end: 8, repeatCount: 1, playbackRate: 1 },
]

async function createYoutubePractice(
  namePrefix: string,
  url: string,
  segments: Record<string, unknown>[],
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'looper',
    categoryIds: [category.id],
    payload: {
      version: 1,
      mediaSource: { origin: 'youtube', mediaKind: 'video', url },
      segments,
    },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

test.describe('Looper execution — YouTube playback (issue #398, ADR-0051)', () => {
  test.describe.configure({ timeout: 60_000 })

  let fixture: PracticeFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createYoutubePractice(
      `E2E looper youtube ${Date.now()}`,
      STABLE_VIDEO_URL,
      SEGMENTS,
    )
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    // YT.Player() replaces the container div with an <iframe> that inherits
    // its class — the iframe IS `.youtube-container`, not a descendant of it.
    await expect(page.locator('iframe.youtube-container')).toBeVisible({ timeout: 30_000 })
    // The real IFrame widget needs a brief moment after appearing to finish
    // its own internal handshake before playback commands are reliable —
    // real users never interact within milliseconds of a video first
    // rendering anyway, so this mirrors realistic timing, not a workaround.
    await page.waitForTimeout(1500)
  })

  test.afterEach(async () => {
    await teardownPracticeFixture(fixture)
  })

  test('renders the YouTube IFrame player instead of a native element, with the same segment UI', async ({
    page,
  }) => {
    await expect(page.locator('video.native-media')).toHaveCount(0)
    await expect(page.locator('.audio-placeholder')).toHaveCount(0)
    await expect(page.locator('.segment-counter')).toHaveText('1 / 2')
    await expect(page.locator('.segment-title')).toHaveText('Intro')
  })

  test('the video keeps a real 16:9 aspect ratio and stays centered, not stretched/shifted', async ({
    page,
  }) => {
    // Regression guard: new YT.Player() replaces the div with an <iframe>
    // carrying YouTube's own raw 640×360 default, which Angular's scoped
    // CSS can't touch (it lacks the _ngcontent attribute view encapsulation
    // relies on) — without ::ng-deep + an aspect-ratio-locked wrapper, the
    // iframe stayed at its raw size while stretching to fill .player-area,
    // leaving the video content shifted to one side instead of centered.
    const iframeBox = (await page.locator('iframe.youtube-container').boundingBox())!
    const frameBox = (await page.locator('.media-frame').boundingBox())!

    expect(iframeBox.width / iframeBox.height).toBeCloseTo(16 / 9, 1)
    const leftGap = iframeBox.x - frameBox.x
    const rightGap = frameBox.x + frameBox.width - (iframeBox.x + iframeBox.width)
    expect(Math.abs(leftGap - rightGap)).toBeLessThan(2)
  })

  test('Empezar starts real playback and a fixed-repeat segment auto-advances', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    // "Intro" (0–2s, repeatCount 2) takes ~4s of real playback via the
    // polling loop (issue #398) — generous timeout for IFrame buffering.
    await expect(page.locator('.segment-title')).toHaveText('Estribillo', { timeout: 20_000 })
    await expect(page.locator('.segment-counter')).toHaveText('2 / 2')
    await expect(page.locator('.rep-counter')).toHaveText('Repetición 1 / 1')
  })

  test('clicking a segment chip jumps directly to it via seekTo()', async ({ page }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    await page.locator('.seg-chip', { hasText: 'Estribillo' }).click()

    await expect(page.locator('.segment-title')).toHaveText('Estribillo')
    await expect(page.locator('.seg-chip', { hasText: 'Estribillo' })).toHaveClass(
      /seg-chip--current/,
    )
  })

  test("the playback-rate slider only lands on the IFrame API's fixed steps", async ({ page }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.rate-value')).toHaveText('1x')

    const handle = page.locator('.rate-control .p-slider-handle')
    const box = (await handle.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 10 })
    await page.mouse.up()

    const text = await page.locator('.rate-value').textContent()
    const rate = Number(text!.replace('x', ''))
    expect([0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]).toContain(rate)
  })
})

test.describe('Looper execution — YouTube load error (issue #398)', () => {
  test('an unavailable video ID shows a load error with a working Reintentar button', async ({
    page,
  }) => {
    const fixture = await createYoutubePractice(
      `E2E looper youtube error ${Date.now()}`,
      // A syntactically well-formed (11-char) but non-existent video ID —
      // an obviously malformed one never even reaches YouTube's servers to
      // get a proper error response, it just hangs forever.
      'https://youtu.be/e2e00000001',
      SEGMENTS,
    )

    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)

      const errorMessage = page.getByText('No se pudo cargar el audio/vídeo').first()
      await expect(errorMessage).toBeVisible({ timeout: 20_000 })
      await expect(page.getByRole('button', { name: 'Reintentar' }).first()).toBeVisible()

      await page.getByRole('button', { name: 'Reintentar' }).first().click()

      await expect(errorMessage).toBeVisible({ timeout: 20_000 })
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })
})
