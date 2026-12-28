import { vi } from 'vitest'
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

/** Timers still alive once Angular's own pending re-render has run. */
function liveTimers(): number {
  vi.advanceTimersByTime(50)
  return vi.getTimerCount()
}

describe('FretboardNotesExecutionComponent', () => {
  let fixture: ComponentFixture<FretboardNotesExecutionComponent>

  function create(overrides: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({
      imports: [FretboardNotesExecutionComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(FretboardNotesExecutionComponent)
    fixture.componentRef.setInput('payload', { ...PAYLOAD, ...overrides })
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

  describe('end conditions', () => {
    function started(overrides: Record<string, unknown>) {
      const component = create(overrides).componentInstance
      component.start()
      return component
    }

    it.each([
      [{ endCondition: 'time' }, 'results'],
      [{ endCondition: 'first', noteCount: 9 }, 'results'],
      [{ endCondition: 'time', onTimeUp: 'continue' }, 'answering'],
      [{ endCondition: 'count', noteCount: 9 }, 'answering'],
      [{ endCondition: 'free' }, 'answering'],
      [{}, 'answering'],
    ])('when the time runs out with %j the phase is %s', (overrides, phase) => {
      const component = started(overrides)

      component.timeExpired()

      expect(component.phase()).toBe(phase)
    })

    it.each(['time', 'free'])('ignores the question limit with endCondition %s', (endCondition) => {
      const component = started({ endCondition, noteCount: 1, allowedNotes: ['C'] })

      component.onAnswer('C')
      component.advance()

      expect(component.phase()).toBe('answering')
    })
  })

  describe('positions', () => {
    const positions = [
      { string: 4, fret: 7 },
      { string: 3, fret: 9 },
      { string: 2, fret: 6 },
    ]
    const asked = (component: FretboardNotesExecutionComponent, times: number) =>
      Array.from({ length: times }, () => {
        const { string, fret } = component.currentPosition()!
        component.advance()
        return `${string}:${fret}`
      })

    it('asks every given position before repeating, never twice in a row', () => {
      const component = create({ positions, noteCount: null }).componentInstance
      component.start()

      const seen = asked(component, 60)

      for (let i = 0; i < seen.length; i += 3) {
        expect(seen.slice(i, i + 3).sort()).toEqual(['2:6', '3:9', '4:7'])
      }
      expect(seen.some((p, i) => i > 0 && p === seen[i - 1])).toBe(false)
    })

    it('keeps working with a single position', () => {
      const component = create({
        positions: [positions[0]],
        noteCount: null,
      }).componentInstance
      component.start()

      expect(asked(component, 3)).toEqual(['4:7', '4:7', '4:7'])
    })
  })

  describe('internal timers', () => {
    const COUNTDOWN = { timer: { mode: 'countdown', seconds: 2 }, allowedNotes: ['C'] }
    const PULSE = { timer: { mode: 'beat_pulse', bpm: 60 } }

    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    function started(overrides: Record<string, unknown>) {
      const component = create(overrides).componentInstance
      component.start()
      return component
    }

    it('counts a question as wrong when its countdown runs out', () => {
      const component = started(COUNTDOWN)

      vi.advanceTimersByTime(2000)

      expect(component.wrongCount()).toBe(1)
      expect(liveTimers()).toBe(1)
    })

    it('counts an unanswered beat as failed', () => {
      const component = started(PULSE)

      vi.advanceTimersByTime(3000)

      expect(component.wrongCount()).toBe(3)
      expect(component.settledCount()).toBe(3)
    })

    it('keeps a single beat pulse interval over many beats', () => {
      started(PULSE)

      vi.advanceTimersByTime(5000)
      vi.advanceTimersByTime(500)

      expect(liveTimers()).toBe(1)
    })

    for (const [name, overrides] of [
      ['countdown', COUNTDOWN],
      ['beat pulse', PULSE],
    ] as const) {
      it(`stands still while paused and resumes a single timer (${name})`, () => {
        const component = started(overrides)

        component.pause()
        component.pause()
        vi.advanceTimersByTime(10_000)
        expect(liveTimers()).toBe(0)
        expect(component.wrongCount()).toBe(0)

        component.resume()
        component.resume()
        expect(liveTimers()).toBe(1)
      })

      it(`leaves no timer after finishing early or being destroyed (${name})`, () => {
        const component = started(overrides)
        vi.advanceTimersByTime(1000)
        component.finish()
        vi.advanceTimersByTime(200)
        expect(liveTimers()).toBe(0)

        component.start()
        vi.advanceTimersByTime(1000)
        fixture.destroy()
        vi.advanceTimersByTime(200)
        expect(liveTimers()).toBe(0)
      })
    }

    it('ignores answers while paused', () => {
      const component = started(COUNTDOWN)
      component.pause()

      component.onAnswer('C')

      expect(component.correctCount()).toBe(0)
      expect(liveTimers()).toBe(0)
    })

    it('holds the pending advance while paused after an answer', () => {
      const component = started(COUNTDOWN)
      component.onAnswer('C')

      component.pause()
      vi.advanceTimersByTime(10_000)
      expect(component.phase()).toBe('feedback')

      component.resume()
      vi.advanceTimersByTime(600)
      expect(component.phase()).toBe('answering')
      expect(liveTimers()).toBe(1)
    })

    it('advances once when the right note is pressed twice', () => {
      const component = started({ onWrongAnswer: 'block_until_correct', allowedNotes: ['C'] })

      component.onAnswer('C')
      component.onAnswer('C')

      expect(liveTimers()).toBe(1)
    })
  })

  it('records one answer per question, excluding pauses, and marks the open one as interrupted', () => {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] })
    create({ onWrongAnswer: 'auto_advance' })
    const component = fixture.componentInstance
    const answers: Record<string, unknown>[] = []
    component.answered.subscribe((a) => answers.push({ ...a }))
    // Over plain HTTP there is no crypto.randomUUID.
    vi.stubGlobal('crypto', {})

    component.start()
    vi.advanceTimersByTime(1000)
    component.pause()
    vi.advanceTimersByTime(5000)
    component.resume()
    vi.advanceTimersByTime(500)
    component.onAnswer('C')
    vi.advanceTimersByTime(1000)
    component.skipQuestion()
    component.closeOpenQuestion()
    component.closeOpenQuestion()

    expect(answers.map((a) => a['questionNumber'])).toEqual([1, 2, 3])
    expect(answers[0]).toMatchObject({ responseTimeMs: 1500, limitMs: null, answerNote: 'C' })
    expect(answers.map((a) => a['outcome']).slice(1)).toEqual(['skipped', 'interrupted'])
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  describe('location mode', () => {
    const zone = {
      questionMode: 'location',
      strings: [4],
      positions: [
        { string: 4, fret: 0 },
        { string: 4, fret: 12 },
      ],
      visibleFrets: { from: 0, to: 12 },
      onWrongAnswer: 'manual_advance',
    }

    it('asks once per string and note and accepts any of its positions', () => {
      create(zone)
      const component = fixture.componentInstance
      const answers: Record<string, unknown>[] = []
      component.answered.subscribe((a) => answers.push({ ...a }))
      component.start()

      component.onPick([{ string: 4, fret: 12 }])

      expect(component.correctCount()).toBe(1)
      expect(answers[0]).toMatchObject({
        mode: 'location',
        fret: 12,
        answerString: 4,
        answerFret: 12,
        outcome: 'correct',
      })
    })

    it('shows the right positions after a wrong pick', () => {
      create(zone)
      const component = fixture.componentInstance
      component.start()

      component.onPick([{ string: 4, fret: 5 }])

      expect(component.wrongCount()).toBe(1)
      expect(component.wrongPick()).toEqual([{ string: 4, fret: 5 }])
      expect(component.solution()).toHaveLength(2)
      expect(component.isNeckLocked()).toBe(true)
    })
  })

  // MASTIL-04 (issue #609): the position picked is not the one the question was built from.
  it('does not start a round with the note just found elsewhere on the string', () => {
    // The first round asks A then G; the second one is shuffled to start with G.
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0.999999).mockReturnValue(0)
    const component = create({
      questionMode: 'location',
      strings: [3],
      // G twice, then A: the G question stands for the open string and the 12th fret.
      positions: [
        { string: 3, fret: 0 },
        { string: 3, fret: 12 },
        { string: 3, fret: 2 },
      ],
      noteCount: null,
    }).componentInstance
    component.start()

    expect(component.askedNote()).toBe('A')
    component.onPick([{ string: 3, fret: 2 }])
    component.advance()
    expect(component.askedNote()).toBe('G')
    component.onPick([{ string: 3, fret: 0 }])
    component.advance()

    expect(component.askedNote()).toBe('A')
    random.mockRestore()
  })

  describe('locate_all mode', () => {
    const zone = {
      questionMode: 'locate_all',
      strings: [3, 4],
      // Both are A.
      positions: [
        { string: 3, fret: 2 },
        { string: 4, fret: 7 },
      ],
      visibleFrets: { from: 0, to: 12 },
      onWrongAnswer: 'manual_advance',
    }

    function play(overrides: Record<string, unknown> = {}) {
      create({ ...zone, ...overrides })
      const component = fixture.componentInstance
      const answers: Record<string, unknown>[] = []
      component.answered.subscribe((a) => answers.push({ ...a }))
      component.start()
      return { component, answers }
    }

    it('records hits, wrong and missed positions on confirm', () => {
      const { component, answers } = play()

      component.onToggle([{ string: 4, fret: 7 }])
      component.onToggle([{ string: 4, fret: 5 }])
      expect(component.wrongCount()).toBe(0)
      component.confirmPicks()

      expect(component.wrongCount()).toBe(1)
      expect(answers).toHaveLength(1)
      expect(answers[0]).toMatchObject({
        mode: 'locate_all',
        string: null,
        outcome: 'wrong',
        positions: {
          hits: [{ string: 4, fret: 7 }],
          wrong: [{ string: 4, fret: 5 }],
          missed: [{ string: 3, fret: 2 }],
        },
      })
      expect(component.missed()).toHaveLength(1)
    })

    it('corrects at once and closes when everything is found', () => {
      const { component, answers } = play({ checkMode: 'immediate' })

      component.onToggle([{ string: 4, fret: 5 }])
      expect(component.wrongPick()).toHaveLength(1)
      component.onToggle([{ string: 4, fret: 7 }])
      expect(answers).toHaveLength(0)
      component.onToggle([{ string: 3, fret: 2 }])

      expect(answers[0]).toMatchObject({ outcome: 'wrong' })
      expect(component.wrongCount()).toBe(1)
    })

    it('lets a blocked question be corrected without recording it twice', () => {
      const { component, answers } = play({ onWrongAnswer: 'block_until_correct' })

      component.onToggle([{ string: 4, fret: 7 }])
      component.confirmPicks()
      expect(component.missed()).toEqual([])
      component.onToggle([{ string: 3, fret: 2 }])
      component.confirmPicks()

      expect(answers).toHaveLength(1)
      expect(component.wrongCount()).toBe(1)
      expect(component.feedback()).toBe('correct')
    })
  })
})
