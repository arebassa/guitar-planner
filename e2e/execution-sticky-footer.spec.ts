import { test, expect, type Page } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createGuitarProPractice,
  createFreePractice,
  teardownPracticeFixture,
  type PracticeFixture,
} from './helpers/api'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FIXTURE_PATH = path.join(__dirname, 'fixtures/12-bar-blues.gp')

/** Regression guard for #362 (footer hidden below the fold), #368 (a stray
 *  padding-bottom left a gap of real tab content showing below the footer)
 *  and #370 (footer partially covered by the fixed session-progress panel):
 *  the sticky footer must never overlap the fixed bottom panel. When content
 *  overflows the viewport (`requireFlush`), it must additionally sit flush
 *  against the panel with no gap — that flush contact only happens once
 *  `position: sticky` actually engages, which needs scrollable overflow; for
 *  short content that never scrolls, the footer sits right after the content
 *  instead, with a legitimate gap before the fixed panel below it. */
async function assertFooterNeverOverlapsPanel(page: Page, options: { requireFlush: boolean }) {
  const footer = page.locator('.exercise-shell__actions')
  const panel = page.locator('.bottom-panel')
  const content = page.locator('.execution-content')

  const scrollHeight = await content.evaluate((el) => el.scrollHeight)
  const positions = [0, Math.floor(scrollHeight / 2), scrollHeight]

  for (const y of positions) {
    await content.evaluate((el, top) => {
      el.scrollTop = top
    }, y)
    await expect(footer).toBeVisible()

    const footerBox = await footer.boundingBox()
    const panelBox = await panel.boundingBox()
    if (!footerBox || !panelBox) throw new Error('footer or bottom panel not found')

    // The footer's bottom edge must never sit below the panel's top edge.
    expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(panelBox.y + 1)
    if (options.requireFlush) {
      expect(panelBox.y - (footerBox.y + footerBox.height)).toBeLessThanOrEqual(1)
    }

    // The footer must actually be the top-most element at its own center —
    // not silently painted over by the panel (the original #362/#370 bugs).
    const cx = footerBox.x + footerBox.width / 2
    const cy = footerBox.y + footerBox.height / 2
    const isTopmostInsideFooter = await page.evaluate(
      ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.exercise-shell__actions'),
      { x: cx, y: cy },
    )
    expect(isTopmostInsideFooter).toBe(true)
  }
}

test.describe('Execution sticky footer (issues #362/#368/#370)', () => {
  test('long Guitar Pro content: footer stays visible and unobstructed at every scroll position', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 900, height: 500 })
    const fixture = await createGuitarProPractice(
      `E2E footer long ${Date.now()}`,
      FIXTURE_PATH,
      '12-bar-blues.gp',
    )
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await page.getByRole('button', { name: 'Empezar' }).click()
      await expect(page.getByRole('button', { name: 'Mapa de calor' })).toBeEnabled({
        timeout: 30_000,
      })
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Saltar' })).toBeVisible()

      await assertFooterNeverOverlapsPanel(page, { requireFlush: true })
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('short exercise: footer is visible without needing to scroll, no regression', async ({
    page,
  }) => {
    const fixture = await createFreePractice(`E2E footer short ${Date.now()}`)
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      // `free` has no dynamic execution component, so the shell shows "Hecho"
      // rather than "Terminar" — only "Saltar" is common to every exercise type.
      await expect(page.getByRole('button', { name: 'Saltar' })).toBeVisible()

      // Short content never scrolls, so `position: sticky` never engages —
      // the footer sits right after the content, with a legitimate gap
      // before the fixed bottom panel rather than flush against it.
      await assertFooterNeverOverlapsPanel(page, { requireFlush: false })
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })
})
