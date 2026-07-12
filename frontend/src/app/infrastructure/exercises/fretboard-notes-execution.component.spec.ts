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

  it('finish() first shows the results phase, only completing on a second call', () => {
    // The shared shell's "Terminar" button calls finish() — the first call
    // moves it to the results phase (shows accuracy/streak summary); only a
    // second call (clicking "Terminar" again) actually emits `completed`.
    create()
    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()
    fixture.detectChanges()
    expect(fixture.componentInstance.phase()).toBe('results')
    expect(emitted).toEqual([])

    fixture.componentInstance.finish()
    expect(emitted).toEqual([null])
  })
})
