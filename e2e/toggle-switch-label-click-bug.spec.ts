import { test, expect } from '@playwright/test'
import { createCategory, createExercise, archiveCategory, archiveExercise } from './helpers/api'

// Regression coverage for issue #444 / ADR-0062: wrapping p-toggleswitch in a
// native <label> makes it silently no-op on mouse click — the browser's
// native label→control click-forwarding fires once, and PrimeNG's own host
// (click) listener on p-toggleswitch fires again from the same bubbling
// click, so the two toggles cancel out. Only a keyboard Space activation
// (which skips label-forwarding) worked before the fix. This test uses a
// real .click(), not page.keyboard.press('Space') — the seam this bug breaks.
test('the "Solo favoritos" toggle on /exercises actually toggles on a real mouse click', async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E toggle-click category ${suffix}`)
  const favorite = await createExercise({
    name: `E2E toggle-click favorite ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
    favorite: true,
  })
  const plain = await createExercise({
    name: `E2E toggle-click plain ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
    favorite: false,
  })

  try {
    await page.goto('/exercises')

    await expect(page.getByText(favorite.name)).toBeVisible()
    await expect(page.getByText(plain.name)).toBeVisible()

    // Click directly on the switch itself.
    await page
      .locator('.filter-check-row', { hasText: 'Solo favoritos' })
      .locator('p-toggleswitch')
      .click()

    await expect(page.getByText(favorite.name)).toBeVisible()
    await expect(page.getByText(plain.name)).toHaveCount(0)

    // Click the adjacent label text — must also toggle (back off here).
    await page.getByText('Solo favoritos').click()

    await expect(page.getByText(favorite.name)).toBeVisible()
    await expect(page.getByText(plain.name)).toBeVisible()
  } finally {
    await archiveExercise(favorite.id)
    await archiveExercise(plain.id)
    await archiveCategory(category.id)
  }
})

test('keyboard activation (Tab + Space) still toggles "Solo favoritos", unaffected by the click fix', async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E toggle-keyboard category ${suffix}`)
  const favorite = await createExercise({
    name: `E2E toggle-keyboard favorite ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
    favorite: true,
  })
  const plain = await createExercise({
    name: `E2E toggle-keyboard plain ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
    favorite: false,
  })

  try {
    await page.goto('/exercises')

    await expect(page.getByText(favorite.name)).toBeVisible()
    await expect(page.getByText(plain.name)).toBeVisible()

    await page
      .locator('.filter-check-row', { hasText: 'Solo favoritos' })
      .locator('p-toggleswitch [role="switch"]')
      .focus()
    await page.keyboard.press('Space')

    await expect(page.getByText(favorite.name)).toBeVisible()
    await expect(page.getByText(plain.name)).toHaveCount(0)
  } finally {
    await archiveExercise(favorite.id)
    await archiveExercise(plain.id)
    await archiveCategory(category.id)
  }
})
