import { test, expect } from '@playwright/test'
import { createCategory, archiveCategory } from './helpers/api'

// Coverage for issue #472: the categories p-treeselect (PrimeNG 21.1.9) fails
// to close on an outside click once a *parent* (expandable) tree node has
// received focus — its outside-click detection silently no-ops in that case,
// leaving the overlay covering the top of the page indefinitely. Reproduces
// reliably only for a node with children (tabindex="0", PrimeNG's
// roving-tabindex "active" node) — a leaf node (tabindex="-1") does not
// reproduce it, so the test builds its own parent+child hierarchy rather
// than relying on whichever seeded category happens to have children
// (ADR-0048's no-pre-existing-rows convention, and determinism: a fresh leaf
// category would silently pass without exercising the bug at all).
//
// Uses page.mouse.click() at explicit coordinates rather than
// locator.click({force:true}) — the latter didn't reliably reproduce either
// the bug or the fix during investigation (its synthetic click didn't
// consistently bubble to the document-level listener both PrimeNG's own
// outside-click detection and this fix's workaround rely on).
//
// Escape was also suspected initially but turned out not to be broken — it
// closes correctly with a normal ~300-400ms animation delay, confirmed via a
// properly auto-retrying assertion rather than a synchronous, non-waiting
// check. Not covered here since there's no regression to guard against.
test('a click outside the overlay closes it after a parent tree node has focus', async ({
  page,
}) => {
  const suffix = Date.now()
  const parent = await createCategory(`E2E treeselect outside-click parent ${suffix}`)
  const child = await createCategory(`E2E treeselect outside-click child ${suffix}`, parent.id)
  try {
    await page.goto('/exercises/new/free')
    await page.locator('#field-categories').click()
    await expect(page.getByRole('tree')).toBeVisible()

    const parentNode = page.locator('li[role="treeitem"]', { hasText: parent.name })
    await expect(parentNode).not.toHaveClass(/p-tree-node-leaf/)
    await parentNode.locator('.p-tree-node-content').click()
    await expect(page.getByRole('tree')).toBeVisible()

    // A genuinely inert area — not a link/button that could trigger
    // navigation or an unrelated dialog — and confirmed outside the overlay
    // panel's own bounding box, not just nominally "a different element".
    const labelBox = await page.locator('label[for="field-name"]').boundingBox()
    await page.mouse.click(labelBox!.x + 5, labelBox!.y + 5)
    await expect(page.getByRole('tree')).toBeHidden()
  } finally {
    await archiveCategory(child.id)
    await archiveCategory(parent.id)
  }
})
