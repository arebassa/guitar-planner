import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { provideTranslateService } from '@ngx-translate/core'
import { ExerciseExecutionShellComponent } from './exercise-execution-shell.component'
import { CriterionFreeComponent } from './criterion-free.component'
import type { SuccessCriterionPayload } from '../../domain/practice'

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
})
