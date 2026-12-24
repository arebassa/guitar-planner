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

  it('shows string-name labels on the fretboard, so a partial string subset is identifiable (issue #381)', () => {
    // Regression: showStringNames was hardcoded to false, making it
    // impossible to tell which physical strings a drill using fewer than 6
    // strings was actually showing.
    create()
    const labels = Array.from(fixture.nativeElement.querySelectorAll('svg text'))
      .map((el: Element) => el.textContent?.trim())
      .filter(Boolean)
    // strings [1, 2, 3] => high e, B, G (see FretboardSvgComponent.stringName)
    expect(labels).toEqual(expect.arrayContaining(['e', 'B', 'G']))
  })

  it('emits sessionEnded on reaching the results screen, so the time stops there (issue #544)', () => {
    create()
    let ended = 0
    fixture.componentInstance.sessionEnded.subscribe(() => ended++)

    fixture.componentInstance.finish()

    expect(ended).toBe(1)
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
