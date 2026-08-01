import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { provideTranslateService } from '@ngx-translate/core'
import { DashboardComponent } from './dashboard.component'
import { DashboardService } from '../../application/dashboard.service'
import { PracticeService } from '../../application/practice.service'
import type { Practice } from '../../domain/practice'
import type { DashboardData } from '../../domain/dashboard'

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

const dashboardData = (overrides: Partial<DashboardData> = {}): DashboardData => ({
  weeklyGoal: { completed: 0, partial: 0, partialWeight: 0, goal: 3 },
  activePractice: null,
  pendingCount: 0,
  tip: null,
  ...overrides,
})

describe('DashboardComponent — Practice.snapshotTemplateName / label (ADR-0057)', () => {
  let fixture: ComponentFixture<DashboardComponent>

  function create(todayPractices: Practice[], data: DashboardData = dashboardData()) {
    const dashboardSvc: { get: Mock<() => Promise<DashboardData>> } = {
      get: vi.fn().mockResolvedValue(data),
    }
    const practiceSvc: { getByDate: Mock<() => Promise<Practice[]>> } = {
      getByDate: vi.fn().mockResolvedValue(todayPractices),
    }
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'es' }),
        { provide: DashboardService, useValue: dashboardSvc },
        { provide: PracticeService, useValue: practiceSvc },
      ],
    })
    fixture = TestBed.createComponent(DashboardComponent)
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
})
