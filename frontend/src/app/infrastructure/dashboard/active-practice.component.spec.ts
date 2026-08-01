import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { ActivePracticeComponent } from './active-practice.component'
import type { Practice } from '../../domain/practice'

// ADR-0057: the generating Template's name is the primary heading, `label`
// (a free-text time-slot tag) is a small pill — both independently
// conditional, inserted between the state eyebrow and the progress line.
const practice = (overrides: Partial<Practice> = {}): Practice => ({
  id: 'practice-1',
  templateId: 'template-1',
  state: 'in_progress',
  type: 'normal',
  totalDurationMinutes: 30,
  overallRating: null,
  notes: null,
  plannedExercises: [],
  regeneratedFromId: null,
  scheduledDate: null,
  label: null,
  snapshotTemplateName: null,
  preStartCountdownSeconds: 0,
  startedAt: '2026-07-26T00:00:00.000Z',
  completedAt: null,
  createdAt: '2026-07-26T00:00:00.000Z',
  updatedAt: '2026-07-26T00:00:00.000Z',
  ...overrides,
})

describe('ActivePracticeComponent — Practice.snapshotTemplateName / label (ADR-0057)', () => {
  let fixture: ComponentFixture<ActivePracticeComponent>

  function create(p: Practice) {
    TestBed.configureTestingModule({
      imports: [ActivePracticeComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(ActivePracticeComponent)
    fixture.componentRef.setInput('practice', p)
    fixture.detectChanges()
    return fixture
  }

  it('renders the template name as the primary heading and label as a pill', () => {
    create(practice({ label: 'Mañana', snapshotTemplateName: 'Rutina de técnica' }))

    const card: HTMLElement = fixture.nativeElement.querySelector('.active-card')
    expect(card.querySelector('.active-label-pill')?.textContent?.trim()).toBe('Mañana')
    expect(card.querySelector('.active-name')?.textContent?.trim()).toBe('Rutina de técnica')
  })

  it('falls back to exactly the pre-ADR-0057 look when neither label nor snapshotTemplateName is set', () => {
    create(practice())

    const card: HTMLElement = fixture.nativeElement.querySelector('.active-card')
    expect(card.querySelector('.active-label-pill')).toBeNull()
    expect(card.querySelector('.active-name')).toBeNull()
    expect(card.querySelector('.active-info')).not.toBeNull()
  })
})
