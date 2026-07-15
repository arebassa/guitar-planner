import { test, expect } from '@playwright/test'
import { getFirstChordWithBarreFingering } from './helpers/api'

test.describe('Chord fingering diagram display mode (issue #379)', () => {
  test('switches a barre from a solid bar to individual labeled dots in Nota mode, and back in Ninguno mode', async ({
    page,
  }) => {
    const chordId = await getFirstChordWithBarreFingering()
    await page.goto(`/library/chords/${chordId}`)

    const cards = page.locator('.fingering-card')
    await expect(cards.first().locator('app-chord-diagram svg')).toBeVisible()

    // A barre renders as an arc-shaped <path> ("Ninguno", the default,
    // configured with barreChordStyle: 'arc' so the bar picks up the app's
    // palette instead of svguitar's hardcoded-black rectangle style) — find
    // whichever fingering card actually has one, rather than assuming a
    // specific position/order.
    const cardCount = await cards.count()
    let svg = null
    for (let i = 0; i < cardCount; i++) {
      const candidate = cards.nth(i).locator('app-chord-diagram svg')
      if ((await candidate.locator('path').count()) > 0) {
        svg = candidate
        break
      }
    }
    if (!svg) throw new Error('Expected at least one fingering card with a barre')
    await expect(svg.locator('path')).toHaveCount(1)
    // svguitar always renders an (empty, when unconfigured) title text node —
    // "Ninguno" has no note/interval labels beyond that.
    const noteLabels = svg.locator('text:not(.title)')
    const baselineLabelCount = await noteLabels.count()

    await page.getByRole('button', { name: 'Nota' }).click()

    // With a display mode active, the barre is no longer drawn as a bar —
    // every fretted position, including the ones it used to cover, gets its
    // own note label instead.
    await expect(svg.locator('path')).toHaveCount(0)
    await expect.poll(() => noteLabels.count()).toBeGreaterThan(baselineLabelCount)

    await page.getByRole('button', { name: 'Ninguno' }).click()

    await expect(svg.locator('path')).toHaveCount(1)
    await expect.poll(() => noteLabels.count()).toBe(baselineLabelCount)
  })
})
