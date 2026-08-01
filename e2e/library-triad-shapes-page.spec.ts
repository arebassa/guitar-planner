import { test, expect } from '@playwright/test'
import { getMajorTriadShape, restoreTriadShape } from './helpers/api'

// Coverage for issue #506 / ADR-0070: viewing the TriadShape grid, editing a
// shape's fret offsets, saving, and restoring it back to its canonical
// (formula-computed) value.
const FRET_ROWS = 5

test.describe('Library Triad Shapes page', () => {
  test('grid renders, editing a cell persists, and restoring resets it to the canonical value', async ({
    page,
  }) => {
    // Establish a known baseline ourselves rather than depending on whatever
    // this shape happens to hold from prior runs — restore is idempotent.
    const baseline = await restoreTriadShape((await getMajorTriadShape()).id)
    const strings = baseline.stringSet.split('-').map(Number)

    const target = baseline.notes.find((n) => n.fretOffset !== 0)
    if (!target) throw new Error('expected at least one non-zero offset in the canonical shape')
    const newOffset = (target.fretOffset + 2) % FRET_ROWS
    const stringIdx = strings.indexOf(target.string)

    try {
      await page.goto('/library/triad-shapes')

      await expect(page.getByRole('heading', { name: 'Formas de tríada' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Mayor' })).toBeVisible()

      const activePanel = page.locator('p-tabpanel[data-p-active="true"]')
      const rowHeader = activePanel.locator('.shape-grid__row-header', {
        hasText: 'Cuerdas 4-3-2',
      })
      await expect(rowHeader).toBeVisible()
      const cellButton = rowHeader.locator('xpath=following-sibling::button[1]')

      // Open the editor for the major/4-3-2/root cell.
      await cellButton.click()
      await expect(page.getByText('Mayor · Cuerdas 4-3-2 · Raíz')).toBeVisible()

      // Edit: move the target string's note to a different fret row.
      const rects = page.locator('.editor-grid rect')
      await rects.nth(stringIdx * FRET_ROWS + newOffset).click()

      // Save.
      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page.getByText('Forma guardada')).toBeVisible()

      const afterSave = await getMajorTriadShape()
      expect(afterSave.notes.find((n) => n.string === target.string)?.fretOffset).toBe(newOffset)

      // Reopen the editor and restore to the canonical value.
      await cellButton.click()
      await expect(page.getByText('Mayor · Cuerdas 4-3-2 · Raíz')).toBeVisible()
      await page.getByRole('button', { name: 'Restaurar original' }).click()
      await expect(page.getByText('Forma restaurada a su valor original')).toBeVisible()

      const afterRestore = await getMajorTriadShape()
      expect(afterRestore.notes).toEqual(baseline.notes)
    } finally {
      await restoreTriadShape(baseline.id)
    }
  })
})
