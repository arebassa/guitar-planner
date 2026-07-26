import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { TranslateService, provideTranslateService } from '@ngx-translate/core'
import { FilterSectionComponent } from './filter-section.component'

@Component({
  standalone: true,
  imports: [FilterSectionComponent],
  template: `
    <app-filter-section
      storageNamespace="exercises"
      sectionKey="difficulty"
      labelKey="filter.difficulty"
    >
      <span class="projected-marker">content</span>
    </app-filter-section>
  `,
})
class ProjectedContentHostComponent {}

describe('FilterSectionComponent', () => {
  let fixture: ComponentFixture<FilterSectionComponent>

  beforeEach(() => {
    localStorage.clear()
  })

  function create(inputs: {
    storageNamespace: string
    sectionKey: string
    labelKey: string
    summary?: string | number | null
  }) {
    TestBed.configureTestingModule({
      imports: [FilterSectionComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(FilterSectionComponent)
    fixture.componentRef.setInput('storageNamespace', inputs.storageNamespace)
    fixture.componentRef.setInput('sectionKey', inputs.sectionKey)
    fixture.componentRef.setInput('labelKey', inputs.labelKey)
    if (inputs.summary !== undefined) fixture.componentRef.setInput('summary', inputs.summary)
    fixture.detectChanges()
    return fixture
  }

  it('starts expanded when nothing is persisted yet', () => {
    create({
      storageNamespace: 'exercises',
      sectionKey: 'difficulty',
      labelKey: 'filter.difficulty',
    })
    expect(fixture.componentInstance.collapsed()).toBe(false)
  })

  it('toggling flips collapsed and persists it under a namespaced key', () => {
    create({
      storageNamespace: 'exercises',
      sectionKey: 'difficulty',
      labelKey: 'filter.difficulty',
    })

    fixture.componentInstance.toggle()
    expect(fixture.componentInstance.collapsed()).toBe(true)
    expect(localStorage.getItem('filter-section.exercises.difficulty')).toBe('true')

    fixture.componentInstance.toggle()
    expect(fixture.componentInstance.collapsed()).toBe(false)
    expect(localStorage.getItem('filter-section.exercises.difficulty')).toBe('false')
  })

  it('reads the persisted collapsed state on init', () => {
    localStorage.setItem('filter-section.exercises.difficulty', 'true')
    create({
      storageNamespace: 'exercises',
      sectionKey: 'difficulty',
      labelKey: 'filter.difficulty',
    })
    expect(fixture.componentInstance.collapsed()).toBe(true)
  })

  it('a different sectionKey under the same namespace persists independently', () => {
    create({ storageNamespace: 'exercises', sectionKey: 'type', labelKey: 'filter.type' })
    fixture.componentInstance.toggle()

    expect(localStorage.getItem('filter-section.exercises.type')).toBe('true')
    expect(localStorage.getItem('filter-section.exercises.difficulty')).toBeNull()
  })

  it('only renders projected content while expanded', () => {
    TestBed.configureTestingModule({
      imports: [ProjectedContentHostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    const hostFixture = TestBed.createComponent(ProjectedContentHostComponent)
    hostFixture.detectChanges()

    expect(hostFixture.nativeElement.querySelector('.projected-marker')).not.toBeNull()

    const section = hostFixture.debugElement.query(
      (de) => de.componentInstance instanceof FilterSectionComponent,
    ).componentInstance as FilterSectionComponent
    section.toggle()
    hostFixture.detectChanges()

    expect(hostFixture.nativeElement.querySelector('.projected-marker')).toBeNull()
  })

  describe('summary formatting', () => {
    // The summary only ever shows while collapsed — expanded, the content is
    // already visible, so a count/name next to the label would be redundant.
    it('does not show a summary while expanded, even with a value set', () => {
      create({
        storageNamespace: 'exercises',
        sectionKey: 'difficulty',
        labelKey: 'filter.difficulty',
        summary: 2,
      })
      expect(fixture.nativeElement.querySelector('.filter-section-summary')).toBeNull()
    })

    it('shows "(summary)" next to the label once collapsed, when summary is a positive count', () => {
      create({
        storageNamespace: 'exercises',
        sectionKey: 'difficulty',
        labelKey: 'filter.difficulty',
        summary: 2,
      })
      fixture.componentInstance.toggle()
      fixture.detectChanges()
      const el: HTMLElement = fixture.nativeElement.querySelector('.filter-section-summary')
      expect(el?.textContent?.trim()).toBe('(2)')
    })

    it('shows "(summary)" once collapsed, when summary is a name string', () => {
      create({
        storageNamespace: 'exercises',
        sectionKey: 'categories',
        labelKey: 'exercise.filter.categories',
        summary: 'Técnica',
      })
      fixture.componentInstance.toggle()
      fixture.detectChanges()
      const el: HTMLElement = fixture.nativeElement.querySelector('.filter-section-summary')
      expect(el?.textContent?.trim()).toBe('(Técnica)')
    })

    it.each([null, undefined, '', 0])(
      'hides the summary span while collapsed when summary is %p',
      (summary) => {
        create({
          storageNamespace: 'exercises',
          sectionKey: 'difficulty',
          labelKey: 'filter.difficulty',
          summary: summary as string | number | null,
        })
        fixture.componentInstance.toggle()
        fixture.detectChanges()
        expect(fixture.nativeElement.querySelector('.filter-section-summary')).toBeNull()
      },
    )
  })

  it('resolves the label reactively — updates once a translation becomes available after construction', async () => {
    create({
      storageNamespace: 'exercises',
      sectionKey: 'difficulty',
      labelKey: 'filter.difficulty',
    })

    const translate = TestBed.inject(TranslateService)
    translate.setTranslation('es', { filter: { difficulty: 'Dificultad' } }, true)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    const title: HTMLElement = fixture.nativeElement.querySelector('.filter-section-title')
    expect(title.textContent).toContain('Dificultad')
  })
})
