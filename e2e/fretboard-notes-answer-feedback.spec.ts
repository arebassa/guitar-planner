import { test, expect } from '@playwright/test'
import {
  createFretboardNotesPractice,
  teardownFretboardNotesPractice,
  openExecution,
} from './helpers/api'

test.describe('Fretboard Notes answer feedback colors (issue #383)', () => {
  test('renders a real, visible color for both a correct and a wrong answer click', async ({
    page,
  }) => {
    // Regression: answerBtnClass() already applied 'correct-answer'/
    // 'wrong-answer' classes at the right time, but the CSS behind them
    // referenced --green-500/--red-400 — custom properties that don't exist
    // anywhere in this app — so the browser rendered no color at all
    // (border-color fell back to currentColor, the color-mix() background
    // declaration was dropped as invalid). Fixed to use the real tokens
    // (--success-color/--danger-color).
    const fixture = await createFretboardNotesPractice(`E2E answer feedback ${Date.now()}`)
    try {
      await openExecution(page, fixture.practiceId)
      await page.getByRole('button', { name: 'Empezar' }).click()
      await page.waitForSelector('.answer-btn')

      let sawCorrect = false
      let sawWrong = false

      for (let i = 0; i < 10 && (!sawCorrect || !sawWrong); i++) {
        const buttons = page.locator('.answer-btn')
        const count = await buttons.count()
        let clicked = false
        for (let b = 0; b < count; b++) {
          if (!(await buttons.nth(b).isDisabled())) {
            await buttons.nth(b).click()
            clicked = true
            break
          }
        }
        if (!clicked) break

        // Angular applies the feedback classes on the next change-detection
        // cycle after the click, not synchronously within Playwright's
        // .click() resolution — .count() alone is a non-retrying snapshot,
        // so poll briefly instead of racing it.
        const correctBtn = page.locator('.answer-btn.correct-answer')
        const wrongBtn = page.locator('.answer-btn.wrong-answer')

        await expect
          .poll(async () => (await correctBtn.count()) > 0 || (await wrongBtn.count()) > 0)
          .toBe(true)

        if (await correctBtn.count()) {
          sawCorrect = true
          await expect(correctBtn.first()).toHaveCSS('border-color', 'rgb(74, 222, 128)')
        }
        if (await wrongBtn.count()) {
          sawWrong = true
          await expect(wrongBtn.first()).toHaveCSS('border-color', 'rgb(248, 113, 113)')
        }

        // let the auto-advance timers (600ms correct / manual for wrong)
        // settle, then move to the next question if still in feedback
        await page.waitForTimeout(700)
        const nextBtn = page.getByRole('button', { name: 'Siguiente' })
        if (await nextBtn.count()) await nextBtn.click()
      }

      expect(sawCorrect).toBe(true)
      expect(sawWrong).toBe(true)
    } finally {
      await teardownFretboardNotesPractice(fixture)
    }
  })
})
