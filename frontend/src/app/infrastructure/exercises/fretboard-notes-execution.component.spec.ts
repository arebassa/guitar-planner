import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { FretboardNotesExecutionComponent } from './fretboard-notes-execution.component'

const PAYLOAD = {
  version: 1,
  fretFrom: 0,
  fretTo: 5,
  strings: [1, 2, 3],
  allowedNotes: ['C', 'D', 'E'],
  noteCount: null,
  timer: { mode: 'free' },
  answerMode: { mode: 'pool_only' },
  onWrongAnswer: 'manual_advance',
}

describe('FretboardNotesExecutionComponent', () => {
  let fixture: ComponentFixture<FretboardNotesExecutionComponent>

  function create() {
    TestBed.configureTestingModule({
      imports: [FretboardNotesExecutionComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(FretboardNotesExecutionComponent)
    fixture.componentRef.setInput('payload', PAYLOAD)
    fixture.detectChanges()
    return fixture
  }

  it('accepts a plain Record payload and exposes it typed via typedPayload (ExerciseExecutionComponent contract)', () => {
    create()
    expect(fixture.componentInstance.typedPayload.fretFrom).toBe(0)
    expect(fixture.componentInstance.typedPayload.strings).toEqual([1, 2, 3])
  })

  it('no longer accepts a finishRequest input — the component owns its own finish trigger instead', () => {
    // The component's own "Terminar" button (endSession) moves it to the
    // results phase; only from there does it emit `completed`.
    create()
    fixture.componentInstance.endSession()
    fixture.detectChanges()
    expect(fixture.componentInstance.phase()).toBe('results')
  })

  it('emits completed when finishing from the results screen', () => {
    create()
    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.endSession()
    fixture.componentInstance.finishWithCriteria(null)

    expect(emitted).toEqual([null])
  })
})
