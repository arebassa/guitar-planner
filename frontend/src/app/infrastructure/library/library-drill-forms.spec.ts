import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { TranslateService } from '@ngx-translate/core'
import { FretboardDrillFormComponent } from './fretboard-drill-form.component'
import { SweepDrillFormComponent } from './sweep-drill-form.component'
import { DegreesDrillFormComponent } from './degrees-drill-form.component'
import { ScaleService } from '../../application/scale.service'
import type { FretboardDrill } from '../../domain/fretboard-drill'
import type { SweepDrill } from '../../domain/sweep-drill'
import type { DegreesDrill } from '../../domain/degrees-drill'
import type { Scale } from '../../domain/scale'

const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'type-1',
  scaleType: {
    id: 'type-1',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-07-05T00:00:00.000Z',
    updatedAt: '2026-07-05T00:00:00.000Z',
  },
  name: 'C Major',
  fingerings: [],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const FRETBOARD: FretboardDrill = {
  id: 'fretboard-1',
  name: 'Natural notes',
  fretFrom: 1,
  fretTo: 12,
  strings: [1, 2],
  allowedNotes: ['C', 'D'],
  noteCount: 20,
  timer: { mode: 'metronome', bpm: 90 },
  answerMode: { mode: 'multiple_choice', choiceCount: 3 },
  onWrongAnswer: 'manual_advance',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const SWEEP: SweepDrill = {
  id: 'sweep-1',
  name: 'Sweep open',
  allowedNotes: ['C', 'E'],
  strings: [1, 2, 3],
  fretFrom: 2,
  fretTo: 10,
  timer: { mode: 'countdown', seconds: 45 },
  noteCount: null,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const DEGREES: DegreesDrill = {
  id: 'degrees-1',
  name: 'Triads',
  scaleId: 'scale-1',
  selectedDegrees: [0, 3, 4],
  sequenceLength: 6,
  advanceMode: 'manual',
  beatsPerChord: 4,
  createdAt: '2026-07-05T00:00:00.000Z',
}

describe('library drill form components', () => {
  let scaleService: { getAll: jest.Mock<() => Promise<Scale[]>> }

  beforeEach(() => {
    scaleService = { getAll: jest.fn<() => Promise<Scale[]>>().mockResolvedValue([SCALE]) }
    TestBed.configureTestingModule({
      providers: [
        { provide: ScaleService, useValue: scaleService },
        {
          provide: TranslateService,
          useValue: { instant: jest.fn<(key: string) => string>((key) => key) },
        },
      ],
    })
  })

  function createComponent<T>(ctor: new () => T): T {
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new ctor())
  }

  describe('FretboardDrillFormComponent', () => {
    it('populates from an existing drill and builds a typed value', () => {
      const comp = createComponent(FretboardDrillFormComponent)
      comp.drill = FRETBOARD
      comp.ngOnInit()

      expect(comp.timerMode()).toBe('metronome')
      expect(comp.answerMode()).toBe('multiple_choice')
      expect(comp.selectedStrings()).toEqual([1, 2])
      expect(comp.selectedNotes()).toEqual(['C', 'D'])
      expect(comp.getValue()).toEqual({
        name: 'Natural notes',
        fretFrom: 1,
        fretTo: 12,
        strings: [1, 2],
        allowedNotes: ['C', 'D'],
        noteCount: 20,
        timer: { mode: 'metronome', bpm: 90 },
        answerMode: { mode: 'multiple_choice', choiceCount: 3 },
        onWrongAnswer: 'manual_advance',
      })
    })

    it('toggles notes, strings, timer and answer modes while emitting changes', () => {
      const comp = createComponent(FretboardDrillFormComponent)
      const emitted: unknown[] = []
      comp.formChange.subscribe((value) => emitted.push(value))
      comp.ngOnInit()

      comp.form.controls.name.setValue('Pool')
      comp.toggleString(6)
      comp.toggleNote('C')
      comp.setNaturalNotes()
      comp.setAllNotes()
      comp.setInfinite(true)
      comp.setTimerMode('countdown')
      comp.setAnswerMode('all_chromatic')

      expect(comp.infinite()).toBe(true)
      expect(comp.form.controls.noteCount.value).toBeNull()
      expect(comp.getValue()).toEqual(
        expect.objectContaining({
          name: 'Pool',
          noteCount: null,
          timer: { mode: 'countdown', seconds: 60 },
          answerMode: { mode: 'all_chromatic' },
        }),
      )
      expect(emitted.length).toBeGreaterThan(0)
    })

    it('returns null when required form state is invalid', () => {
      const comp = createComponent(FretboardDrillFormComponent)
      comp.ngOnInit()
      comp.form.controls.name.setValue('')

      expect(comp.isValid()).toBe(false)
      expect(comp.getValue()).toBeNull()
    })
  })

  describe('SweepDrillFormComponent', () => {
    it('populates an existing drill and emits a countdown payload on save', () => {
      const comp = createComponent(SweepDrillFormComponent)
      const emitted: unknown[] = []
      comp.initialValue = SWEEP
      comp.formSaved.subscribe((value) => emitted.push(value))

      comp.ngOnInit()
      comp.onSave()

      expect(comp.timerMode()).toBe('countdown')
      expect(comp.infinite()).toBe(true)
      expect(emitted[0]).toEqual({
        name: 'Sweep open',
        allowedNotes: ['C', 'E'],
        strings: [1, 2, 3],
        fretFrom: 2,
        fretTo: 10,
        timer: { mode: 'countdown', seconds: 45 },
        noteCount: null,
      })
    })

    it('updates notes, strings, timer mode and note-count validation', () => {
      const comp = createComponent(SweepDrillFormComponent)
      comp.ngOnInit()

      comp.form.controls.name.setValue('Sweep')
      comp.toggleNote('C')
      comp.toggleString(6)
      comp.setNaturalNotes()
      comp.setAllNotes()
      comp.setTimerMode('free')
      comp.setInfinite(false)
      comp.form.controls.noteCount.setValue(12)

      expect(comp.timerMode()).toBe('free')
      expect(comp.infinite()).toBe(false)
      expect(comp.noNotesSelected()).toBe(false)
      expect(comp.noStringsSelected()).toBe(false)
      expect(comp.pendingValidations()).toEqual([])
    })

    it('does not emit when fret range is invalid', () => {
      const comp = createComponent(SweepDrillFormComponent)
      const emitted: unknown[] = []
      comp.formSaved.subscribe((value) => emitted.push(value))
      comp.ngOnInit()
      comp.form.controls.name.setValue('Bad range')
      comp.form.controls.fretFrom.setValue(10)
      comp.form.controls.fretTo.setValue(2)

      comp.onSave()

      expect(comp.fretRangeInvalid()).toBe(true)
      expect(emitted).toEqual([])
    })
  })

  describe('DegreesDrillFormComponent', () => {
    it('loads scales, selects degrees and emits a bpm-mode payload', async () => {
      const comp = createComponent(DegreesDrillFormComponent)
      const emitted: unknown[] = []
      comp.formSaved.subscribe((value) => emitted.push(value))

      await comp.ngOnInit()
      comp.form.controls.name.setValue('Major triads')
      comp.onScaleChange('scale-1')
      comp.selectPrimaryDegrees()
      comp.setAdvanceMode('bpm')
      comp.form.controls.sequenceLength.setValue(8)
      comp.form.controls.beatsPerChord.setValue(2)
      comp.onSave()

      expect(scaleService.getAll).toHaveBeenCalled()
      expect(comp.selectedScale()).toEqual(SCALE)
      expect(comp.selectedDegrees().length).toBeGreaterThan(0)
      expect(emitted[0]).toEqual({
        name: 'Major triads',
        scaleId: 'scale-1',
        selectedDegrees: comp.selectedDegrees(),
        sequenceLength: 8,
        advanceMode: 'bpm',
        beatsPerChord: 2,
      })
    })

    it('populates an existing manual drill and allows toggling degree selection', async () => {
      const comp = createComponent(DegreesDrillFormComponent)
      comp.initialValue = DEGREES

      await comp.ngOnInit()
      comp.toggleDegree(3)
      comp.toggleDegree(1)

      expect(comp.advanceMode()).toBe('manual')
      expect(comp.form.controls.name.value).toBe('Triads')
      expect(comp.selectedDegrees()).toEqual([0, 1, 4])
      expect(comp.canSave()).toBe(true)
    })

    it('reports validation when scale or degrees are missing', async () => {
      const comp = createComponent(DegreesDrillFormComponent)
      await comp.ngOnInit()
      comp.form.controls.name.setValue('')
      comp.isTouched.set(true)

      expect(comp.canSave()).toBe(false)
      expect(comp.pendingValidations()).toEqual(
        expect.arrayContaining([
          { key: 'validation.degrees_drill.name_required', fieldId: 'drill-name' },
          { key: 'validation.degrees_drill.scale_required', fieldId: 'drill-scale' },
          { key: 'validation.degrees_drill.degrees_required', fieldId: '' },
        ]),
      )
    })
  })
})
