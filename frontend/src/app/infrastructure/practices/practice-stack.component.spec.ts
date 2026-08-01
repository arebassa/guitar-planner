import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { provideTranslateService } from '@ngx-translate/core'
import { PracticeStackComponent } from './practice-stack.component'
import { PracticeService } from '../../application/practice.service'
import { TemplateService } from '../../application/template.service'
import type { Practice } from '../../domain/practice'

// Card content for todayPractices (ADR-0057): the generating Template's name
// is the primary heading, `label` (a free-text time-slot tag) is a small
// pill. Both independently conditional — a Practice with neither falls back
// to exactly the pre-ADR-0057 look (meta line only).
const practice = (overrides: Partial<Practice> = {}): Practice => ({
  id: 'practice-1',
  templateId: 'template-1',
  state: 'pending',
  type: 'normal',
  totalDurationMinutes: 30,
  overallRating: null,
  notes: null,
  plannedExercises: [],
  regeneratedFromId: null,
  scheduledDate: '2026-07-26',
  label: null,
  snapshotTemplateName: null,
  preStartCountdownSeconds: 0,
  startedAt: null,
  completedAt: null,
  createdAt: '2026-07-26T00:00:00.000Z',
  updatedAt: '2026-07-26T00:00:00.000Z',
  ...overrides,
})

describe('PracticeStackComponent — Practice.snapshotTemplateName / label (ADR-0057)', () => {
  let fixture: ComponentFixture<PracticeStackComponent>

  function create(todayPractices: Practice[]) {
    const practiceSvc: {
      getPending: Mock<() => Promise<Practice[]>>
      getByDate: Mock<() => Promise<Practice[]>>
    } = {
      getPending: vi.fn().mockResolvedValue([]),
      getByDate: vi.fn().mockResolvedValue(todayPractices),
    }
    TestBed.configureTestingModule({
      imports: [PracticeStackComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'es' }),
        { provide: PracticeService, useValue: practiceSvc },
        { provide: TemplateService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
      ],
    })
    fixture = TestBed.createComponent(PracticeStackComponent)
    fixture.detectChanges()
    return fixture
  }

  it('renders the template name as the primary heading and label as a pill', async () => {
    create([practice({ label: 'Mañana', snapshotTemplateName: 'Rutina de técnica' })])
    await fixture.whenStable()
    fixture.detectChanges()

    const card: HTMLElement = fixture.nativeElement.querySelector('.scheduled-card')
    expect(card.querySelector('.scheduled-card__label-pill')?.textContent?.trim()).toBe('Mañana')
    expect(card.querySelector('.scheduled-card__name')?.textContent?.trim()).toBe(
      'Rutina de técnica',
    )
  })

  it('falls back to exactly the meta-only look when neither label nor snapshotTemplateName is set', async () => {
    create([practice()])
    await fixture.whenStable()
    fixture.detectChanges()

    const card: HTMLElement = fixture.nativeElement.querySelector('.scheduled-card')
    expect(card.querySelector('.scheduled-card__label-pill')).toBeNull()
    expect(card.querySelector('.scheduled-card__name')).toBeNull()
    expect(card.querySelector('.scheduled-card__meta')).not.toBeNull()
  })

  it('renders the name without a pill when only snapshotTemplateName is set', async () => {
    create([practice({ snapshotTemplateName: 'Rutina de técnica' })])
    await fixture.whenStable()
    fixture.detectChanges()

    const card: HTMLElement = fixture.nativeElement.querySelector('.scheduled-card')
    expect(card.querySelector('.scheduled-card__label-pill')).toBeNull()
    expect(card.querySelector('.scheduled-card__name')?.textContent?.trim()).toBe(
      'Rutina de técnica',
    )
  })
})
