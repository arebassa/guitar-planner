import { test, expect } from '@playwright/test'
import {
  createFreePracticeWithInstructionsGate,
  createQuickPracticeExerciseWithInstructionsGate,
  teardownPracticeFixture,
  teardownQuickPracticeExercise,
  getSettings,
  updateInstructionsGatePreference,
} from './helpers/api'

// Coverage for issue #500 (ADR-0068): a read-first Instructions Gate overlay
// shown before an Exercise's own pre-start screen (Template-generated
// Practices) or before its auto-start (Quick Practice, ADR-0067), whenever
// the Exercise recommends it and the student's global preference doesn't
// override that. See specs/ui/instructions-gate.spec.md.
test.describe('Instructions Gate on the execution flow (issue #500, ADR-0068)', () => {
  test('blocks Empezar on a Template-generated Practice until confirmed, then reveals the normal pre-start screen and collapses the inline instructions', async ({
    page,
  }) => {
    const original = await getSettings()
    await updateInstructionsGatePreference('respect_exercise')
    const fixture = await createFreePracticeWithInstructionsGate(
      `E2E instructions gate template ${Date.now()}`,
    )

    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)

      const overlay = page.locator('.instructions-gate-overlay')
      await expect(overlay).toBeVisible()
      await expect(overlay.getByText('Lee las instrucciones antes de empezar')).toBeVisible()
      await expect(overlay.getByText('Configura el capo en el traste 3')).toBeVisible()

      // The gate is a hard block — Terminar/Hecho must not be reachable
      // while it's up, whether or not Empezar happens to still be present
      // underneath the backdrop.
      await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)

      await overlay.getByRole('button', { name: 'He leído las instrucciones' }).click()
      await expect(overlay).toHaveCount(0)

      // Confirming a gate on a Template-generated Practice only reveals the
      // normal pre-start screen — it does not auto-start the exercise itself.
      const empezar = page.getByRole('button', { name: 'Empezar' })
      await expect(empezar).toBeVisible()

      // Inline instructions accordion starts collapsed right after the gate
      // is acknowledged — showing the same text again immediately would be
      // redundant.
      await expect(page.locator('p-accordion .rich-text')).not.toBeVisible()

      await empezar.click()
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
      await expect(page.locator('p-accordion .rich-text')).not.toBeVisible()
    } finally {
      await teardownPracticeFixture(fixture)
      await updateInstructionsGatePreference(original.instructionsGatePreference)
    }
  })

  // Skip is only exercised here against a Quick Practice, not a
  // Template-generated one: navigating straight to a generated Practice's
  // /execute URL (as every fixture in helpers/api.ts does, deliberately —
  // see its note on why there is no startPractice() helper) leaves the
  // Practice in the `pending` state, and both SkipExercise and
  // RecordExecution require `in_progress` server-side. Only Quick Practice
  // is created already `in_progress` (StartQuickPractice). The
  // Template-generated path for Saltar-from-the-gate is covered at the unit
  // level instead (practice-execution-page.component.spec.ts).
  test('Saltar inside the gate skips a Quick Practice exercise without ever auto-starting it', async ({
    page,
  }) => {
    const original = await getSettings()
    await updateInstructionsGatePreference('always')
    const fixture = await createQuickPracticeExerciseWithInstructionsGate(
      `E2E instructions gate skip ${Date.now()}`,
    )

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: '5 min', exact: true }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)

      const overlay = page.locator('.instructions-gate-overlay')
      await expect(overlay).toBeVisible()

      // Auto-start must not have bypassed the unconfirmed gate.
      await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)

      await overlay.getByRole('button', { name: 'Saltar' }).click()

      // ADR-0067: skipping a Quick Practice's only exercise auto-completes
      // it, returning straight to the listing — same as Saltar from the
      // normal footer.
      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await teardownQuickPracticeExercise(fixture)
      await updateInstructionsGatePreference(original.instructionsGatePreference)
    }
  })

  test('blocks and then relaunches Quick Practice auto-start with no second click (ADR-0067)', async ({
    page,
  }) => {
    const original = await getSettings()
    await updateInstructionsGatePreference('respect_exercise')
    const fixture = await createQuickPracticeExerciseWithInstructionsGate(
      `E2E instructions gate quick ${Date.now()}`,
    )

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: '5 min', exact: true }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)

      const overlay = page.locator('.instructions-gate-overlay')
      await expect(overlay).toBeVisible()
      await expect(overlay.getByText(fixture.exerciseName)).toBeVisible()

      // Auto-start must not have bypassed the unconfirmed gate.
      await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)

      await overlay.getByRole('button', { name: 'He leído las instrucciones' }).click()
      await expect(overlay).toHaveCount(0)

      // Confirming relaunches the auto-start on its own — no second click
      // needed, matching Quick Practice's existing no-second-click guarantee.
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Empezar' })).toHaveCount(0)

      await page.getByRole('button', { name: 'Terminar' }).click()
      await page.locator('.star-btn[aria-label="5"]').click()
      await page.getByRole('button', { name: 'Hecho' }).click()
      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await teardownQuickPracticeExercise(fixture)
      await updateInstructionsGatePreference(original.instructionsGatePreference)
    }
  })

  test('a "never" preference suppresses the gate even when the Exercise recommends it', async ({
    page,
  }) => {
    const original = await getSettings()
    await updateInstructionsGatePreference('never')
    const fixture = await createFreePracticeWithInstructionsGate(
      `E2E instructions gate never ${Date.now()}`,
    )

    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)

      await expect(page.locator('.instructions-gate-overlay')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
    } finally {
      await teardownPracticeFixture(fixture)
      await updateInstructionsGatePreference(original.instructionsGatePreference)
    }
  })
})
