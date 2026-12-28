import { test, expect } from '@playwright/test'
import { createPracticeWithCriterion, teardownPracticeFixture, openExecution } from './helpers/api'

// Issue #641: toggling the maximized view keeps what has been marked.
test('the repetitions survive maximizing and restoring', async ({ page }) => {
  const fixture = await createPracticeWithCriterion(`E2E reps view ${Date.now()}`, {
    version: 1,
    type: 'repetitions',
    count: 3,
  })
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.getByRole('button', { name: 'Maximizar' }).click()
    const ring = page.locator('app-criterion-progress-ring')
    const add = page.locator('app-criterion-counter .pi-plus')
    await add.click()
    await add.click()
    await expect(ring).toContainText('2')

    await page.keyboard.press('Escape')
    await expect(ring).toContainText('2')

    await page.getByRole('button', { name: 'Maximizar' }).click()
    await expect(ring).toContainText('2')
  } finally {
    await teardownPracticeFixture(fixture)
  }
})

test('the ticked checklist items survive maximizing and restoring', async ({ page }) => {
  const fixture = await createPracticeWithCriterion(`E2E checklist view ${Date.now()}`, {
    version: 1,
    type: 'checklist',
    items: ['Pulso estable', 'Sin ruido'],
  })
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    const list = page.locator('app-criteria-list-execution')
    await list.locator('p-checkbox').first().click()
    await expect(list.locator('input[type="checkbox"]').first()).toBeChecked()

    await page.getByRole('button', { name: 'Maximizar' }).click()
    await expect(list).toBeHidden()
    await page.keyboard.press('Escape')

    await expect(list.locator('input[type="checkbox"]').first()).toBeChecked()
  } finally {
    await teardownPracticeFixture(fixture)
  }
})
