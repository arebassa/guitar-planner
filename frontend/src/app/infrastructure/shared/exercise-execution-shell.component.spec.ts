import { vi } from 'vitest'
import { Subject } from 'rxjs'
import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { provideTranslateService } from '@ngx-translate/core'
import { ExerciseExecutionShellComponent } from './exercise-execution-shell.component'
import { CriterionFreeComponent } from './criterion-free.component'
import { CriterionCounterComponent } from './criterion-counter.component'
import { CriterionConsecutiveComponent } from './criterion-consecutive.component'
import { MetronomeWidgetComponent } from './metronome-widget.component'
import { MetronomeClickEngine } from './metronome-click-engine.service'
import { UserSettingsService } from '../../application/user-settings.service'
import type { SuccessCriterionPayload } from '../../domain/practice'
import type { MetronomePreset } from '../../domain/metronome-preset'

@Component({
  standalone: true,
  imports: [ExerciseExecutionShellComponent],
  template: `
    <app-exercise-execution-shell
      title="Chromatic"
      exerciseType="free"
      [difficulty]="2"
      [bpm]="80"
      categoryName="Technique"
      timeRemaining="01:30"
      instructionsHtml="<p>Keep relaxed.</p>"
      [successCriterion]="successCriterion"
      [maximized]="maximized"
      (done)="markDone()"
      (skip)="markSkipped()"
      (criteriaMetChange)="criteriaMet = $event"
    >
      <div exercise-content>central exercise</div>
      <div exercise-feedback>feedback form</div>
    </app-exercise-execution-shell>
  `,
})
class HostComponent {
  doneCount = 0
  skipCount = 0
  criteriaMet: boolean | null = null
  maximized = false
  successCriterion: SuccessCriterionPayload = {
    version: 1,
    type: 'free',
    content: '<p>Clean sound without tension.</p>',
  }

  markDone(): void {
    this.doneCount += 1
  }

  markSkipped(): void {
    this.skipCount += 1
  }
}

@Component({
  standalone: true,
  imports: [ExerciseExecutionShellComponent],
  template: `
    <app-exercise-execution-shell
      title="Chromatic"
      exerciseType="repetitions"
      timeRemaining="01:30"
      [successCriterion]="successCriterion"
      [maximized]="true"
    >
      <div exercise-content>central exercise</div>
    </app-exercise-execution-shell>
  `,
})
class MaximizedRepetitionsHostComponent {
  successCriterion: SuccessCriterionPayload = { version: 1, type: 'repetitions', count: 10 }
}

@Component({
  standalone: true,
  imports: [ExerciseExecutionShellComponent],
  template: `
    <app-exercise-execution-shell
      title="Chromatic"
      exerciseType="consecutive_repetitions"
      [successCriterion]="successCriterion"
      [maximized]="true"
    >
      <div exercise-content>central exercise</div>
    </app-exercise-execution-shell>
  `,
})
class MaximizedConsecutiveHostComponent {
  successCriterion: SuccessCriterionPayload = {
    version: 1,
    type: 'consecutive_repetitions',
    count: 5,
  }
}

@Component({
  standalone: true,
  imports: [ExerciseExecutionShellComponent],
  template: `
    <app-exercise-execution-shell
      title="Chromatic"
      exerciseType="checklist"
      [successCriterion]="successCriterion"
      [maximized]="true"
    >
      <div exercise-content>central exercise</div>
    </app-exercise-execution-shell>
  `,
})
class MaximizedChecklistHostComponent {
  successCriterion: SuccessCriterionPayload = {
    version: 1,
    type: 'checklist',
    items: ['Relaxed shoulders', 'Even tone'],
  }
}

const PRESET: MetronomePreset = {
  id: 'mp-1',
  name: 'Click básico',
  mode: 'basic',
  timeSignature: '4/4',
  beats: [{ subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }],
  rampEnabled: false,
  rampMode: null,
  rampOffsetBpm: null,
  startBpm: null,
  maxBpm: null,
  rampTrigger: null,
  rampInterval: null,
  rampIncrementBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

@Component({
  standalone: true,
  imports: [ExerciseExecutionShellComponent],
  template: `
    <app-exercise-execution-shell
      title="Chromatic"
      [bpm]="80"
      [metronomePreset]="metronomePreset"
      [successCriterion]="successCriterion"
    >
      <div exercise-content>central exercise</div>
    </app-exercise-execution-shell>
  `,
})
class MetronomeHostComponent {
  metronomePreset: MetronomePreset | null = PRESET
  successCriterion: SuccessCriterionPayload = { version: 1, type: 'free', content: '<p>ok</p>' }
}

@Component({
  standalone: true,
  imports: [ExerciseExecutionShellComponent],
  template: `
    <app-exercise-execution-shell
      title="Chromatic"
      exerciseType="repetitions"
      [bpm]="80"
      [metronomePreset]="metronomePreset"
      [successCriterion]="successCriterion"
      [maximized]="true"
    >
      <div exercise-content>central exercise</div>
    </app-exercise-execution-shell>
  `,
})
class MaximizedMetronomeHostComponent {
  metronomePreset: MetronomePreset | null = PRESET
  successCriterion: SuccessCriterionPayload = { version: 1, type: 'repetitions', count: 10 }
}

describe('ExerciseExecutionShellComponent — metronome widget (issue #454)', () => {
  function setup(preset: MetronomePreset | null): ComponentFixture<MetronomeHostComponent> {
    TestBed.configureTestingModule({
      imports: [MetronomeHostComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        {
          provide: MetronomeClickEngine,
          useValue: {
            beat$: new Subject(),
            start: vi.fn(),
            stop: vi.fn(),
            pause: vi.fn(),
            resume: vi.fn(),
            setMuted: vi.fn(),
            setVolume: vi.fn(),
          },
        },
        { provide: UserSettingsService, useValue: { get: vi.fn().mockResolvedValue({}) } },
      ],
    })
    const fixture = TestBed.createComponent(MetronomeHostComponent)
    fixture.componentInstance.metronomePreset = preset
    fixture.detectChanges()
    return fixture
  }

  it('renders the widget inside the criterion row when a preset and bpm are both resolved', () => {
    const fixture = setup(PRESET)
    expect(fixture.debugElement.query(By.directive(MetronomeWidgetComponent))).toBeTruthy()
    expect(fixture.debugElement.query(By.css('.exercise-shell__criterion-row'))).toBeTruthy()
  })

  it('does not render the widget when no preset is resolved', () => {
    const fixture = setup(null)
    expect(fixture.debugElement.query(By.directive(MetronomeWidgetComponent))).toBeNull()
  })
})

describe('ExerciseExecutionShellComponent — compact metronome widget in Maximized Mode (issue #455)', () => {
  function setupMaximized(
    preset: MetronomePreset | null,
  ): ComponentFixture<MaximizedMetronomeHostComponent> {
    TestBed.configureTestingModule({
      imports: [MaximizedMetronomeHostComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        {
          provide: MetronomeClickEngine,
          useValue: {
            beat$: new Subject(),
            start: vi.fn(),
            stop: vi.fn(),
            pause: vi.fn(),
            resume: vi.fn(),
            setMuted: vi.fn(),
            setVolume: vi.fn(),
          },
        },
        { provide: UserSettingsService, useValue: { get: vi.fn().mockResolvedValue({}) } },
      ],
    })
    const fixture = TestBed.createComponent(MaximizedMetronomeHostComponent)
    fixture.componentInstance.metronomePreset = preset
    fixture.detectChanges()
    return fixture
  }

  it('renders a compact metronome widget inside the floating mini-widgets stack, alongside the compact criterion', () => {
    const fixture = setupMaximized(PRESET)

    const widgetEl = fixture.debugElement.query(By.directive(MetronomeWidgetComponent))
    expect(widgetEl).toBeTruthy()
    expect(widgetEl.componentInstance.compact).toBe(true)
    expect(
      fixture.debugElement
        .query(By.css('.exercise-shell__mini-widgets'))
        .nativeElement.contains(widgetEl.nativeElement),
    ).toBe(true)
    expect(
      fixture.debugElement.query(By.css('.exercise-shell__mini-widgets .criterion-ring__value')),
    ).toBeTruthy()
  })

  it('does not render the compact widget when no preset is resolved', () => {
    const fixture = setupMaximized(null)
    expect(fixture.debugElement.query(By.directive(MetronomeWidgetComponent))).toBeNull()
  })
})

describe('ExerciseExecutionShellComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    }).compileComponents()

    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('renders the common execution structure and projected exercise content', () => {
    const text = fixture.nativeElement.textContent
    expect(text).toContain('Chromatic')
    expect(text).toContain('exercise.type_free')
    expect(text).toContain('01:30')
    expect(text).toContain('Keep relaxed.')
    expect(text).toContain('Clean sound without tension.')
    expect(text).toContain('central exercise')
    expect(text).toContain('feedback form')
  })

  it('emits done and skip actions from the shared footer', () => {
    const buttons = fixture.debugElement.queryAll(By.css('button'))

    buttons[0].nativeElement.click()
    buttons[1].nativeElement.click()

    expect(fixture.componentInstance.doneCount).toBe(1)
    expect(fixture.componentInstance.skipCount).toBe(1)
  })

  it('emits criteria state from the shared criteria block', () => {
    const criterion = fixture.debugElement.query(By.directive(CriterionFreeComponent))

    criterion.componentInstance.criteriaMetChange.emit(true)

    expect(fixture.componentInstance.criteriaMet).toBe(true)
  })

  it('hides the header, instructions and criterion when maximized, but keeps content and footer', () => {
    fixture.componentInstance.maximized = true
    fixture.detectChanges()

    const text = fixture.nativeElement.textContent
    expect(text).not.toContain('Chromatic')
    expect(text).not.toContain('Keep relaxed.')
    expect(text).not.toContain('Clean sound without tension.')
    expect(text).toContain('central exercise')
    expect(text).toContain('feedback form')
    expect(fixture.debugElement.queryAll(By.css('button')).length).toBeGreaterThan(0)
  })

  it('does not render a mini criterion widget for a free criterion when maximized', () => {
    fixture.componentInstance.maximized = true
    fixture.detectChanges()

    expect(fixture.debugElement.query(By.directive(CriterionFreeComponent))).toBeNull()
    expect(fixture.debugElement.query(By.css('.exercise-shell__mini-timer'))).toBeTruthy()
  })

  it('drops the 960px max-width cap when maximized, so the exercise content can use the full width', () => {
    expect(
      fixture.debugElement.query(By.css('.exercise-shell.exercise-shell--maximized')),
    ).toBeNull()

    fixture.componentInstance.maximized = true
    fixture.detectChanges()

    expect(
      fixture.debugElement.query(By.css('.exercise-shell.exercise-shell--maximized')),
    ).toBeTruthy()
  })
})

describe('ExerciseExecutionShellComponent — maximized mini widgets', () => {
  it('shows a compact repetitions counter widget when maximized', async () => {
    await TestBed.configureTestingModule({
      imports: [MaximizedRepetitionsHostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    }).compileComponents()
    const fixture = TestBed.createComponent(MaximizedRepetitionsHostComponent)
    fixture.detectChanges()

    const widgets = fixture.debugElement.query(By.css('.exercise-shell__mini-widgets'))
    expect(widgets).toBeTruthy()
    const counter = fixture.debugElement.query(By.directive(CriterionCounterComponent))
    expect(counter).toBeTruthy()
    expect(counter.componentInstance.compact).toBe(true)
    expect(fixture.debugElement.query(By.css('.exercise-shell__mini-timer'))).toBeTruthy()
  })

  it('shows a compact consecutive-repetitions counter widget when maximized', async () => {
    await TestBed.configureTestingModule({
      imports: [MaximizedConsecutiveHostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    }).compileComponents()
    const fixture = TestBed.createComponent(MaximizedConsecutiveHostComponent)
    fixture.detectChanges()

    const counter = fixture.debugElement.query(By.directive(CriterionConsecutiveComponent))
    expect(counter).toBeTruthy()
    expect(counter.componentInstance.compact).toBe(true)
  })

  it('does not show a mini widget for a checklist criterion when maximized', async () => {
    await TestBed.configureTestingModule({
      imports: [MaximizedChecklistHostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    }).compileComponents()
    const fixture = TestBed.createComponent(MaximizedChecklistHostComponent)
    fixture.detectChanges()

    const widgets = fixture.debugElement.query(By.css('.exercise-shell__mini-widgets'))
    expect(widgets).toBeTruthy()
    expect(widgets.nativeElement.textContent.trim()).toBe('')
  })
})
