import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { TemplateTableComponent } from './template-table.component'
import type { PracticeTemplate } from '../../domain/template'

const template = (overrides: Partial<PracticeTemplate> = {}): PracticeTemplate => ({
  id: 'tpl-1',
  name: 'Morning Routine',
  description: null,
  totalDurationMinutes: 30,
  blocks: [
    {
      id: 'b1',
      templateId: 'tpl-1',
      mode: 'category',
      categoryId: 'c1',
      categoryName: 'Chords',
      exerciseId: null,
      exerciseName: null,
      durationMode: 'percent',
      durationPercent: 100,
      durationSeconds: null,
      minExercises: 1,
      maxExercises: 3,
      inheritSubcategories: true,
      order: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  archived: false,
  restBetweenExercises: false,
  restDurationSeconds: 30,
  longRestEveryNExercises: null,
  longRestDurationSeconds: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})

describe('TemplateTableComponent', () => {
  let fixture: ComponentFixture<TemplateTableComponent>

  function create(templates: PracticeTemplate[]) {
    TestBed.configureTestingModule({
      imports: [TemplateTableComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(TemplateTableComponent)
    fixture.componentInstance.templates = templates
    fixture.detectChanges()
    return fixture.componentInstance
  }

  it('renders one row per template with name, duration and block count', () => {
    create([template()])
    const text = fixture.nativeElement.textContent as string
    expect(text).toContain('Morning Routine')
    expect(text).toContain('30')
    expect(text).toContain('1')
  })

  it('shows the empty state when there are no templates', () => {
    create([])
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeTruthy()
  })

  it('emits selected when a row is clicked', () => {
    const tpl = template()
    const comp = create([tpl])
    const emitted: PracticeTemplate[] = []
    comp.selected.subscribe((t: PracticeTemplate) => emitted.push(t))

    const row = fixture.nativeElement.querySelector('tbody tr') as HTMLElement
    row.click()

    expect(emitted).toEqual([tpl])
  })

  it('hides edit/duplicate/archive actions for archived templates', () => {
    create([template({ archived: true })])
    const buttons = fixture.nativeElement.querySelectorAll('.template-table__actions button')
    // Only "view" and "delete" remain for archived templates — delete depends on
    // practice history, not archived state (ADR-0053).
    expect(buttons.length).toBe(2)
  })

  it('shows all five actions for non-archived templates', () => {
    create([template({ archived: false })])
    const buttons = fixture.nativeElement.querySelectorAll('.template-table__actions button')
    expect(buttons.length).toBe(5)
  })
})
