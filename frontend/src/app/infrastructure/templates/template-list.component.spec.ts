import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { TemplateListComponent } from './template-list.component'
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

describe('TemplateListComponent', () => {
  let fixture: ComponentFixture<TemplateListComponent>

  function create(templates: PracticeTemplate[]) {
    TestBed.configureTestingModule({
      imports: [TemplateListComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(TemplateListComponent)
    fixture.componentInstance.templates = templates
    fixture.detectChanges()
    return fixture.componentInstance
  }

  it('does not show the block tags until expanded', () => {
    create([template()])
    expect(fixture.nativeElement.querySelector('.blocks-row')).toBeFalsy()
  })

  it('shows the block tags after toggling expanded on', () => {
    const comp = create([template()])
    comp.toggleExpanded('tpl-1')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.blocks-row')).toBeTruthy()
    expect(fixture.nativeElement.textContent).toContain('Chords')
  })

  it('hides the block tags again after toggling expanded off', () => {
    const comp = create([template()])
    comp.toggleExpanded('tpl-1')
    comp.toggleExpanded('tpl-1')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.blocks-row')).toBeFalsy()
  })

  it('tracks expanded state independently per template', () => {
    const comp = create([template({ id: 'tpl-1' }), template({ id: 'tpl-2' })])
    comp.toggleExpanded('tpl-1')
    expect(comp.isExpanded('tpl-1')).toBe(true)
    expect(comp.isExpanded('tpl-2')).toBe(false)
  })

  it('shows an active/archived state tag on every card', () => {
    create([template({ archived: false })])
    expect(fixture.nativeElement.querySelector('p-tag')).toBeTruthy()
  })

  it('defaults to the stack layout (no grid class)', () => {
    create([template()])
    expect(
      fixture.nativeElement
        .querySelector('.template-stack')
        .classList.contains('template-stack--grid'),
    ).toBe(false)
  })

  it('applies the grid layout class when layout is set to grid', () => {
    create([template()])
    fixture.componentRef.setInput('layout', 'grid')
    fixture.detectChanges()
    expect(
      fixture.nativeElement
        .querySelector('.template-stack')
        .classList.contains('template-stack--grid'),
    ).toBe(true)
  })
})
