import { test, expect } from '@playwright/test'

// Coverage for issue #529: the Biblioteca dropdown moved from a flat list of
// 16 items to "Ejercicios" as a standalone link followed by 5 nested
// submenu groups (Acordes y progresiones, Escalas, Tríadas, Drills de
// mástil, Recursos). The top-level Biblioteca item opens on click; nested
// group items reveal their own submenu on hover (PrimeNG Menubar's own
// desktop interaction pattern, confirmed by inspecting the rendered menu —
// a second click on a nested group toggles it closed instead of open).
//
// Each PrimeNG menu item renders as `<li class="p-menubar-item" aria-label="...">`
// with its own submenu (if any) as a direct child `<ul class="p-menubar-submenu">`
// — every group's submenu exists in the DOM at all times, just hidden via
// `display: none` until hovered/opened, so selectors scope to the specific
// item's own `aria-label` rather than relying on document order or `:visible`.
function submenuOf(page: import('@playwright/test').Page, ariaLabel: string) {
  return page.locator(`.p-menubar-item[aria-label="${ariaLabel}"] > ul.p-menubar-submenu`)
}

test.describe('Nav — Biblioteca menu structure (issue #529)', () => {
  test('Ejercicios is a standalone link, and the 5 groups appear in order', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('menuitem', { name: 'Biblioteca', exact: true }).click()

    const labels = await submenuOf(page, 'Biblioteca')
      .locator('> li > .p-menubar-item-content .p-menubar-item-label')
      .allTextContents()

    expect(labels).toEqual([
      'Ejercicios',
      'Acordes y progresiones',
      'Escalas',
      'Tríadas',
      'Drills de mástil',
      'Recursos',
    ])
  })

  test('Ejercicios navigates directly, with no nested submenu to open first', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('menuitem', { name: 'Biblioteca', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Ejercicios', exact: true }).click()
    await expect(page).toHaveURL(/\/exercises$/)
  })

  test('hovering a group reveals its items, in order, and clicking one navigates', async ({
    page,
  }) => {
    await page.goto('/dashboard')
    await page.getByRole('menuitem', { name: 'Biblioteca', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Tríadas', exact: true }).hover()

    await expect(submenuOf(page, 'Tríadas').locator('.p-menubar-item-label')).toHaveText([
      'Formas',
      'Fluidez',
      'Progresiones diatónicas',
    ])

    await page.getByRole('menuitem', { name: 'Formas', exact: true }).click()
    await expect(page).toHaveURL(/\/library\/triad-shapes$/)
  })

  test('Recursos lists its 5 items in alphabetical order (issue #532)', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('menuitem', { name: 'Biblioteca', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Recursos', exact: true }).hover()

    await expect(submenuOf(page, 'Recursos').locator('.p-menubar-item-label')).toHaveText([
      'Categorías',
      'Consejos',
      'Libros',
      'Plantillas de criterios',
      'Presets de metrónomo',
    ])

    await page.getByRole('menuitem', { name: 'Consejos', exact: true }).click()
    await expect(page).toHaveURL(/\/tips$/)
  })

  test("Presets de metrónomo navigates to Biblioteca's preset list (issue #530)", async ({
    page,
  }) => {
    await page.goto('/dashboard')
    await page.getByRole('menuitem', { name: 'Biblioteca', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Recursos', exact: true }).hover()
    await page.getByRole('menuitem', { name: 'Presets de metrónomo', exact: true }).click()
    await expect(page).toHaveURL(/\/library\/metronome-presets$/)
  })

  test("Categorías navigates to Biblioteca's category tree, and Planificar no longer has it (issue #532)", async ({
    page,
  }) => {
    await page.goto('/dashboard')
    await page.getByRole('menuitem', { name: 'Biblioteca', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Recursos', exact: true }).hover()
    await page.getByRole('menuitem', { name: 'Categorías', exact: true }).click()
    await expect(page).toHaveURL(/\/library\/categories$/)

    await page.getByRole('menuitem', { name: 'Planificar', exact: true }).click()
    await expect(submenuOf(page, 'Planificar').locator('.p-menubar-item-label')).toHaveText([
      'Calendario',
      'Plantillas',
    ])
  })

  test('the top nav no longer has a Metrónomo dropdown (issue #530)', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByRole('menuitem', { name: 'Metrónomo', exact: true })).toHaveCount(0)
  })

  test('the renamed items keep their original routes', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('menuitem', { name: 'Biblioteca', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Drills de mástil', exact: true }).hover()
    await page.getByRole('menuitem', { name: 'Notas en el mástil', exact: true }).click()
    await expect(page).toHaveURL(/\/library\/fretboard-drills$/)
  })

  test('Biblioteca keeps its active-state highlight on /library, /exercises, and /tips routes', async ({
    page,
  }) => {
    const biblioteca = page.getByRole('menuitem', { name: 'Biblioteca', exact: true })

    await page.goto('/library/triad-shapes')
    await expect(biblioteca).toHaveClass(/nav-active/)

    await page.goto('/exercises')
    await expect(biblioteca).toHaveClass(/nav-active/)

    await page.goto('/tips')
    await expect(biblioteca).toHaveClass(/nav-active/)
  })
})
