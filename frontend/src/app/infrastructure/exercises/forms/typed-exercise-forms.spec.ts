import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ExerciseService } from '../../../application/exercise.service'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { VariationService } from '../../../application/variation.service'
import { ScaleService } from '../../../application/scale.service'
import { DegreesDrillService } from '../../../application/degrees-drill.service'
import { StrummingPatternService } from '../../../application/strumming-pattern.service'
import { ChordService } from '../../../application/chord.service'
import { ChordProgressionService } from '../../../application/chord-progression.service'
import { SweepDrillService } from '../../../application/sweep-drill.service'
import { FretboardDrillService } from '../../../application/fretboard-drill.service'
import { ScalesExerciseFormComponent } from './scales-exercise-form.component'
import { DegreeChangesExerciseFormComponent } from './degree-changes-exercise-form.component'
import { StrummingExerciseFormComponent } from './strumming-exercise-form.component'
import { ChordChangesExerciseFormComponent } from './chord-changes-exercise-form.component'
import { ChordProgressionExerciseFormComponent } from './chord-progression-exercise-form.component'
import { SightReadingExerciseFormComponent } from './sight-reading-exercise-form.component'
import { FretboardSweepExerciseFormComponent } from './fretboard-sweep-exercise-form.component'
import { FretboardNotesExerciseFormComponent } from './fretboard-notes-exercise-form.component'
import type { Exercise } from '../../../domain/exercise'
import type { Scale } from '../../../domain/scale'
import type { DegreesDrill } from '../../../domain/degrees-drill'
import type { StrummingPattern } from '../../../domain/strumming-pattern'
import type { Variation } from '../../../domain/variation'
import type { Chord } from '../../../domain/chord'
import type { ChordProgression } from '../../../domain/chord-progression'
import type { SweepDrill } from '../../../domain/sweep-drill'
import type { FretboardDrill } from '../../../domain/fretboard-drill'

const CATEGORY_NODE = [{ key: 'cat-1', label: 'Technique' }]

const EXERCISE: Exercise = {
  id: 'ex-1',
  name: 'Existing',
  successCriteria: { version: 1, type: 'free', content: null },
  difficulty: 3,
  bpm: null,
  instructions: null,
  manualPriority: null,
  maintenanceFrequency: null,
  fixedDuration: false,
  minDurationMinutes: null,
  maxDurationMinutes: null,
  targetDurationMinutes: null,
  bpmProgressionStep: null,
  favorite: false,
  archived: false,
  temporaryBlockUntil: null,
  physicalIntensity: 3,
  isWarmup: false,
  type: 'free',
  payload: { version: 1 },
  url: null,
  categories: [{ id: 'cat-1', name: 'Technique', type: 'exercise' }],
  title: null,
  artistComposer: null,
  section: null,
  repertoireStatusKey: null,
  currentBpm: null,
  targetBpm: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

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
  fingerings: [
    {
      id: 'finger-1',
      scaleId: 'scale-1',
      label: 'Box 1',
      order: 1,
      startFret: 3,
      fretSpan: 4,
      positions: [],
      createdAt: '2026-07-05T00:00:00.000Z',
      updatedAt: '2026-07-05T00:00:00.000Z',
    },
  ],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const DRILL: DegreesDrill = {
  id: 'drill-1',
  name: 'Triads',
  scaleId: 'scale-1',
  selectedDegrees: [0, 3, 4],
  sequenceLength: 4,
  advanceMode: 'manual',
  beatsPerChord: 4,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const PATTERN: StrummingPattern = {
  id: 'pattern-1',
  name: 'Down Up',
  timeSignature: '4/4',
  subdivision: 'eighth',
  bars: 1,
  generationMode: 'fixed',
  pattern: [{ beat: 0, stroke: 'down' }],
  randomConstraints: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const CHORD_A: Chord = {
  id: 'chord-a',
  name: 'Am',
  root: 'A',
  quality: 'm',
  difficulty: 2,
  tags: [],
}
const CHORD_B: Chord = {
  id: 'chord-b',
  name: 'G',
  root: 'G',
  quality: 'major',
  difficulty: 1,
  tags: [],
}

const PROGRESSION: ChordProgression = {
  id: 'progression-1',
  name: 'Am G',
  chords: [
    { chordId: 'chord-a', fingeringId: null },
    { chordId: 'chord-b', fingeringId: 'fingering-b' },
  ],
  key: 'C',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const SWEEP_DRILL: SweepDrill = {
  id: 'sweep-1',
  name: 'Open notes',
  allowedNotes: ['C', 'D'],
  strings: [1, 2, 3],
  fretFrom: 1,
  fretTo: 12,
  timer: { mode: 'countdown', seconds: 60 },
  noteCount: 20,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const FRETBOARD_DRILL: FretboardDrill = {
  id: 'fretboard-1',
  name: 'Natural notes',
  fretFrom: 1,
  fretTo: 12,
  strings: [1, 2],
  allowedNotes: ['C', 'D', 'E'],
  noteCount: null,
  timer: { mode: 'metronome', bpm: 80 },
  answerMode: { mode: 'pool_only' },
  onWrongAnswer: 'manual_advance',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const VARIATION: Variation = {
  id: 'var-1',
  exerciseId: 'ex-1',
  name: 'Faster',
  description: null,
  difficulty: null,
  bpm: 120,
  key: null,
  pattern: null,
  fingering: null,
  state: 'proposed',
  notes: null,
  payload: { repetitions: 8 },
  archived: false,
  resolvedDifficulty: 3,
  resolvedBpm: 120,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

function makeRoute(id: string | null = null) {
  return { snapshot: { paramMap: { get: jest.fn().mockReturnValue(id) } } }
}

function nextTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function fillBaseForm(comp: {
  form: { controls: Record<string, { setValue: (value: never) => void }> }
}) {
  comp.form.controls['name'].setValue('Typed exercise' as never)
  comp.form.controls['difficulty'].setValue(3 as never)
  comp.form.controls['categoryIds'].setValue(CATEGORY_NODE as never)
}

describe('typed exercise forms', () => {
  let exerciseService: {
    create: jest.Mock<() => Promise<Exercise>>
    update: jest.Mock<() => Promise<Exercise>>
    getOne: jest.Mock<() => Promise<Exercise>>
  }
  let attachmentService: { upload: jest.Mock<() => Promise<void>> }
  let bookRefService: { create: jest.Mock<() => Promise<void>> }
  let variationService: {
    getAll: jest.Mock<() => Promise<Variation[]>>
    create: jest.Mock<() => Promise<Variation>>
    update: jest.Mock<() => Promise<Variation>>
    archive: jest.Mock<() => Promise<Variation>>
  }
  let scaleService: {
    getAll: jest.Mock<() => Promise<Scale[]>>
    getById: jest.Mock<() => Promise<Scale>>
  }
  let degreesDrillService: { getAll: jest.Mock<() => Promise<DegreesDrill[]>> }
  let strummingPatternService: {
    getAll: jest.Mock<() => Promise<StrummingPattern[]>>
    getById: jest.Mock<() => Promise<StrummingPattern>>
    create: jest.Mock<() => Promise<StrummingPattern>>
  }
  let chordService: {
    search: jest.Mock<() => Promise<Chord[]>>
  }
  let chordProgressionService: {
    getAll: jest.Mock<() => Promise<ChordProgression[]>>
    create: jest.Mock<() => Promise<ChordProgression>>
  }
  let sweepDrillService: { getAll: jest.Mock<() => Promise<SweepDrill[]>> }
  let fretboardDrillService: { getAll: jest.Mock<() => Promise<FretboardDrill[]>> }
  let router: { navigate: jest.Mock<() => Promise<boolean>> }
  let messageService: { add: jest.Mock }
  let confirmationService: { confirm: jest.Mock }

  beforeEach(() => {
    exerciseService = {
      create: jest.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      update: jest.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      getOne: jest.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
    }
    attachmentService = { upload: jest.fn<() => Promise<void>>().mockResolvedValue(undefined) }
    bookRefService = { create: jest.fn<() => Promise<void>>().mockResolvedValue(undefined) }
    variationService = {
      getAll: jest.fn<() => Promise<Variation[]>>().mockResolvedValue([VARIATION]),
      create: jest.fn<() => Promise<Variation>>().mockResolvedValue(VARIATION),
      update: jest.fn<() => Promise<Variation>>().mockResolvedValue(VARIATION),
      archive: jest.fn<() => Promise<Variation>>().mockResolvedValue(VARIATION),
    }
    scaleService = {
      getAll: jest.fn<() => Promise<Scale[]>>().mockResolvedValue([SCALE]),
      getById: jest.fn<() => Promise<Scale>>().mockResolvedValue(SCALE),
    }
    degreesDrillService = {
      getAll: jest.fn<() => Promise<DegreesDrill[]>>().mockResolvedValue([DRILL]),
    }
    strummingPatternService = {
      getAll: jest.fn<() => Promise<StrummingPattern[]>>().mockResolvedValue([PATTERN]),
      getById: jest.fn<() => Promise<StrummingPattern>>().mockResolvedValue(PATTERN),
      create: jest.fn<() => Promise<StrummingPattern>>().mockResolvedValue({
        ...PATTERN,
        id: 'pattern-created',
      }),
    }
    chordService = {
      search: jest.fn<() => Promise<Chord[]>>().mockResolvedValue([CHORD_A, CHORD_B]),
    }
    chordProgressionService = {
      getAll: jest.fn<() => Promise<ChordProgression[]>>().mockResolvedValue([PROGRESSION]),
      create: jest.fn<() => Promise<ChordProgression>>().mockResolvedValue({
        ...PROGRESSION,
        id: 'progression-created',
      }),
    }
    sweepDrillService = {
      getAll: jest.fn<() => Promise<SweepDrill[]>>().mockResolvedValue([SWEEP_DRILL]),
    }
    fretboardDrillService = {
      getAll: jest.fn<() => Promise<FretboardDrill[]>>().mockResolvedValue([FRETBOARD_DRILL]),
    }
    router = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    messageService = { add: jest.fn() }
    confirmationService = { confirm: jest.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: ExerciseService, useValue: exerciseService },
        { provide: AttachmentService, useValue: attachmentService },
        { provide: BookReferenceService, useValue: bookRefService },
        { provide: VariationService, useValue: variationService },
        { provide: ScaleService, useValue: scaleService },
        { provide: DegreesDrillService, useValue: degreesDrillService },
        { provide: StrummingPatternService, useValue: strummingPatternService },
        { provide: ChordService, useValue: chordService },
        { provide: ChordProgressionService, useValue: chordProgressionService },
        { provide: SweepDrillService, useValue: sweepDrillService },
        { provide: FretboardDrillService, useValue: fretboardDrillService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: makeRoute() },
        { provide: MessageService, useValue: messageService },
        { provide: ConfirmationService, useValue: confirmationService },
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

  describe('ScalesExerciseFormComponent', () => {
    it('loads available scales and exposes fingering options', async () => {
      const comp = createComponent(ScalesExerciseFormComponent)

      await comp.ngOnInit()
      await nextTick()
      comp.selectedScaleId = 'scale-1'

      expect(scaleService.getAll).toHaveBeenCalled()
      expect(comp.availableScales()).toEqual([SCALE])
      expect(comp.fingeringOptions()).toEqual([
        { label: 'Todas las posiciones', value: null },
        { label: 'Box 1', value: 'finger-1' },
      ])
    })

    it('creates a scales exercise with the selected scale payload', async () => {
      const comp = createComponent(ScalesExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.selectedScaleId = 'scale-1'
      comp.selectedFingerId = 'finger-1'
      comp.displayMode = 'interval'
      comp.direction = 'ascending'

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'scales',
          payload: {
            version: 1,
            scaleId: 'scale-1',
            scaleFingerId: 'finger-1',
            displayMode: 'interval',
            direction: 'ascending',
          },
        }),
      )
      expect(router.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    it('does not save while missing a selected scale and reports pending validation', async () => {
      const comp = createComponent(ScalesExerciseFormComponent)
      fillBaseForm(comp as never)

      await comp.onSave()

      expect(exerciseService.create).not.toHaveBeenCalled()
      expect(comp.pendingValidations()).toContainEqual({
        key: 'exercise.scales.scale_required',
        fieldId: 'scale-select',
      })
    })
  })

  describe('DegreeChangesExerciseFormComponent', () => {
    it('loads drills and scales and derives the selected drill', async () => {
      const comp = createComponent(DegreeChangesExerciseFormComponent)

      await comp.ngOnInit()
      await nextTick()
      comp.onDrillChange('drill-1')

      expect(degreesDrillService.getAll).toHaveBeenCalled()
      expect(scaleService.getAll).toHaveBeenCalled()
      expect(comp.selectedDrill()).toEqual(DRILL)
      expect(comp.scaleNameById().get('scale-1')).toBe('C Major')
    })

    it('creates a degree changes exercise with the selected drill payload', async () => {
      const comp = createComponent(DegreeChangesExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.onDrillChange('drill-1')

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'degree_changes',
          payload: { version: 1, degreesDrillId: 'drill-1' },
        }),
      )
      expect(router.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    it('navigates to create or edit the backing drill', () => {
      const comp = createComponent(DegreeChangesExerciseFormComponent)

      comp.goToNewDrill()
      comp.onDrillChange('drill-1')
      comp.goToEditDrill()

      expect(router.navigate).toHaveBeenCalledWith(['/library/degrees-drills/new'])
      expect(router.navigate).toHaveBeenCalledWith(['/library/degrees-drills', 'drill-1', 'edit'])
    })
  })

  describe('StrummingExerciseFormComponent', () => {
    it('searches, selects and clears a strumming pattern', async () => {
      const comp = createComponent(StrummingExerciseFormComponent)

      comp.searchPatterns({ query: 'down' })
      await Promise.resolve()
      comp.onPatternSelected({ value: PATTERN })

      expect(comp.patternSearchResults()).toEqual([PATTERN])
      expect(comp.selectedPattern()).toEqual(PATTERN)
      expect(comp.form.controls.strummingPatternId.value).toBe('pattern-1')

      comp.clearSelectedPattern()
      expect(comp.selectedPattern()).toBeNull()
      expect(comp.form.controls.strummingPatternId.value).toBeNull()
    })

    it('creates a strumming exercise with pattern payload', async () => {
      const comp = createComponent(StrummingExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.onPatternSelected({ value: PATTERN })

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'strumming',
          payload: { version: 2, strummingPatternId: 'pattern-1' },
        }),
      )
      expect(router.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    it('creates an inline pattern and uses it in the exercise form', async () => {
      const comp = createComponent(StrummingExerciseFormComponent)
      comp.newPatternForm.controls.name.setValue('Fresh pattern')
      comp.newPatternForm.controls.pattern.setValue([{ beat: 0, stroke: 'down' }])

      await comp.saveAndUsePattern()

      expect(strummingPatternService.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Fresh pattern' }),
      )
      expect(comp.selectedPattern()?.id).toBe('pattern-created')
      expect(comp.form.controls.strummingPatternId.value).toBe('pattern-created')
      expect(comp.creatingNewPattern()).toBe(false)
    })

    it('creates and edits variations in edit mode', async () => {
      const comp = createComponent(StrummingExerciseFormComponent)
      comp.exerciseInput = {
        ...EXERCISE,
        type: 'strumming',
        payload: { version: 2, strummingPatternId: 'pattern-1' },
      }
      await comp.ngOnInit()

      expect(comp.variations()).toEqual([VARIATION])
      comp.variationForm.controls.name.setValue('Slow')
      comp.variationForm.controls.bpm.setValue(80)
      comp.variationForm.controls.repetitions.setValue(4)
      await comp.saveVariation()
      expect(variationService.create).toHaveBeenCalledWith(
        'ex-1',
        expect.objectContaining({ name: 'Slow', bpm: 80, payload: { version: 1, repetitions: 4 } }),
      )

      comp.editVariation(VARIATION)
      comp.variationForm.controls.name.setValue('Faster edited')
      await comp.saveVariation()
      expect(variationService.update).toHaveBeenCalledWith(
        'ex-1',
        'var-1',
        expect.objectContaining({ name: 'Faster edited' }),
      )
    })

    it('archives a variation through confirmation', async () => {
      const comp = createComponent(StrummingExerciseFormComponent)
      comp.exerciseInput = {
        ...EXERCISE,
        type: 'strumming',
        payload: { version: 2, strummingPatternId: 'pattern-1' },
      }
      await comp.ngOnInit()

      comp.archiveVariation(VARIATION)
      const accept = (
        confirmationService.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      ).accept
      await accept()

      expect(variationService.archive).toHaveBeenCalledWith('ex-1', 'var-1')
    })
  })

  describe('ChordChangesExerciseFormComponent', () => {
    it('searches, selects, removes and fingers chords', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)

      comp.searchChords({ query: 'a' })
      await Promise.resolve()
      comp.form.controls.generationMode.setValue('fixed')
      comp.onChordSelected({ value: CHORD_A })
      comp.onChordSelected({ value: CHORD_B })
      comp.onFingeringChange('chord-a', 'fingering-a')

      expect(comp.chordSearchResults()).toEqual([CHORD_A, CHORD_B])
      expect(comp.selectedChords()).toEqual([
        { chordId: 'chord-a', fingeringId: 'fingering-a' },
        { chordId: 'chord-b', fingeringId: null },
      ])
      expect(comp.fixedSequence()).toEqual([CHORD_A, CHORD_B])

      comp.onChordRemoved({ value: CHORD_B })
      expect(comp.selectedChords()).toEqual([{ chordId: 'chord-a', fingeringId: 'fingering-a' }])
      expect(comp.form.controls.chordCount.value).toBe(1)
    })

    it('loads a chord progression into the form', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)

      comp.openProgressionPicker()
      comp.searchProgressions({ query: 'am' })
      await Promise.resolve()
      await comp.onProgressionSelected({ value: PROGRESSION })

      expect(comp.progressionSearchResults()).toEqual([PROGRESSION])
      expect(comp.selectedChords()).toEqual(PROGRESSION.chords)
      expect(comp.fixedSequence().map((c) => c.id)).toEqual(['chord-a', 'chord-b'])
      expect(comp.sourceProgressionId()).toBe('progression-1')
      expect(comp.loadingFromProgression()).toBe(false)
    })

    it('creates a chord changes exercise with random constraints', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.onChordSelected({ value: CHORD_A })
      comp.onChordSelected({ value: CHORD_B })
      comp.form.controls.generationMode.setValue('random')
      comp.form.controls.randomSequenceLength.setValue(8)

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'chord_changes',
          payload: expect.objectContaining({
            version: 1,
            chords: [
              { chordId: 'chord-a', fingeringId: null },
              { chordId: 'chord-b', fingeringId: null },
            ],
            generationMode: 'random',
            randomConstraints: { sequenceLength: 8 },
          }),
        }),
      )
    })

    it('saves the selected chords as a reusable progression', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)
      comp.onChordSelected({ value: CHORD_A })
      comp.onChordSelected({ value: CHORD_B })

      comp.openSaveAsProgression()
      comp.newProgressionForm.controls.name.setValue('Saved progression')
      await comp.saveProgression()

      expect(chordProgressionService.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Saved progression' }),
      )
      expect(comp.sourceProgressionId()).toBe('progression-created')
      expect(comp.savingAsProgression()).toBe(false)
    })

    it('creates and edits chord changes variations', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)
      comp.exerciseInput = {
        ...EXERCISE,
        type: 'chord_changes',
        payload: { version: 1, chords: [] },
      }
      await comp.ngOnInit()

      comp.variationForm.controls.name.setValue('Two chords')
      comp.variationForm.controls.bpm.setValue(90)
      comp.variationForm.controls.beatsPerChord.setValue(2)
      comp.variationForm.controls.sequenceLength.setValue(6)
      await comp.saveVariation()
      expect(variationService.create).toHaveBeenCalledWith(
        'ex-1',
        expect.objectContaining({
          name: 'Two chords',
          bpm: 90,
          payload: { version: 1, beatsPerChord: 2, sequenceLength: 6 },
        }),
      )

      comp.editVariation(VARIATION)
      comp.variationForm.controls.name.setValue('Edited')
      await comp.saveVariation()
      expect(variationService.update).toHaveBeenCalledWith(
        'ex-1',
        'var-1',
        expect.objectContaining({ name: 'Edited' }),
      )
    })
  })

  describe('ChordProgressionExerciseFormComponent', () => {
    it('adds and removes degrees while keeping the form validity flag in sync', () => {
      const comp = createComponent(ChordProgressionExerciseFormComponent)

      comp.newDegreeValue = 4
      comp.newDegreeQuality = 'major'
      comp.confirmAddDegree()
      expect(comp.degrees()).toEqual([{ degree: 4, quality: 'major' }])
      expect(comp.form.controls.degreesValid.value).toBe(true)

      comp.removeDegree(0)
      expect(comp.degrees()).toEqual([])
      expect(comp.form.controls.degreesValid.value).toBe(false)
    })

    it('creates a chord progression exercise with degrees and pattern reference', async () => {
      const comp = createComponent(ChordProgressionExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.form.controls.mode.setValue('minor')
      comp.newDegreeValue = 1
      comp.newDegreeQuality = 'minor'
      comp.confirmAddDegree()
      comp.onPatternSelected({ value: PATTERN })

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'chord_progression',
          payload: {
            version: 1,
            mode: 'minor',
            degrees: [{ degree: 1, quality: 'minor' }],
            strummingPatternRef: 'pattern-1',
            generationMode: 'fixed',
            randomConstraints: null,
          },
        }),
      )
    })

    it('creates an inline strumming pattern and uses it in the progression form', async () => {
      const comp = createComponent(ChordProgressionExerciseFormComponent)
      comp.newPatternForm.controls.name.setValue('Progression pattern')
      comp.newPatternForm.controls.pattern.setValue([{ beat: 0, stroke: 'down' }])

      await comp.saveAndUsePattern()

      expect(strummingPatternService.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Progression pattern' }),
      )
      expect(comp.selectedPattern()?.id).toBe('pattern-created')
      expect(comp.form.controls.strummingPatternRef.value).toBe('pattern-created')
    })

    it('creates and edits chord progression variations', async () => {
      const comp = createComponent(ChordProgressionExerciseFormComponent)
      comp.exerciseInput = {
        ...EXERCISE,
        type: 'chord_progression',
        payload: {
          version: 1,
          degrees: [{ degree: 1, quality: 'minor' }],
          strummingPatternRef: 'pattern-1',
        },
      }
      await comp.ngOnInit()

      comp.variationForm.controls.name.setValue('In G')
      comp.variationForm.controls.key.setValue('G')
      comp.variationForm.controls.bpm.setValue(100)
      await comp.saveVariation()
      expect(variationService.create).toHaveBeenCalledWith(
        'ex-1',
        expect.objectContaining({ name: 'In G', bpm: 100, payload: { version: 1, key: 'G' } }),
      )

      comp.editVariation({ ...VARIATION, payload: { key: 'A' } })
      comp.variationForm.controls.name.setValue('In A')
      await comp.saveVariation()
      expect(variationService.update).toHaveBeenCalledWith(
        'ex-1',
        'var-1',
        expect.objectContaining({ name: 'In A', payload: { version: 1, key: 'A' } }),
      )
    })
  })

  describe('SightReadingExerciseFormComponent', () => {
    it('loads scales, loads selected scale fingerings and manages note ranges', async () => {
      const comp = createComponent(SightReadingExerciseFormComponent)

      await comp.ngOnInit()
      await nextTick()
      comp.form.controls.scaleId.setValue('scale-1')
      comp.onScaleSelected({ value: 'scale-1' })
      await nextTick()

      expect(scaleService.getAll).toHaveBeenCalled()
      expect(scaleService.getById).toHaveBeenCalledWith('scale-1')
      expect(comp.allScales()).toEqual([SCALE])
      expect(comp.selectedScale()).toEqual(SCALE)

      const initialRanges = comp.noteRanges().length
      comp.addRange()
      expect(comp.noteRanges().length).toBe(initialRanges + 1)
      comp.moveRange(1, -1)
      comp.removeRange(0)
      expect(comp.noteRanges().length).toBe(initialRanges)
    })

    it('creates a sight reading exercise with musical options payload', async () => {
      const comp = createComponent(SightReadingExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.form.controls.scaleId.setValue('scale-1')
      comp.form.controls.scaleFingerId.setValue('finger-1')
      comp.form.controls.timeSignature.setValue('3/4')
      comp.form.controls.barCount.setValue(12)
      comp.form.controls.figureHalf.setValue(true)
      comp.form.controls.figureQuarter.setValue(false)
      comp.form.controls.figureEighth.setValue(true)
      comp.form.controls.figureSixteenth.setValue(false)
      comp.form.controls.includeRests.setValue(true)
      comp.form.controls.melodicContour.setValue('stepwise')
      comp.form.controls.showPreparationScreen.setValue(false)
      comp.noteRanges.set([{ id: 'range-1', name: 'Treble', from: 'E4', to: 'G5' }])

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'sight_reading',
          payload: {
            version: 1,
            scaleId: 'scale-1',
            scaleFingerId: 'finger-1',
            timeSignature: '3/4',
            barCount: 12,
            noteFigures: { half: true, quarter: false, eighth: true, sixteenth: false },
            includeRests: true,
            melodicContour: 'stepwise',
            noteRanges: [{ name: 'Treble', from: 'E4', to: 'G5' }],
            showPreparationScreen: false,
          },
        }),
      )
      expect(router.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    it('blocks save when no note figure is selected or a note range is invalid', async () => {
      const comp = createComponent(SightReadingExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.form.controls.scaleId.setValue('scale-1')
      comp.form.controls.scaleFingerId.setValue('finger-1')
      comp.form.controls.figureQuarter.setValue(false)
      comp.form.controls.figureEighth.setValue(false)
      comp.noteRanges.set([{ id: 'range-1', name: '', from: 'G5', to: 'E4' }])

      await comp.onSave()

      expect(exerciseService.create).not.toHaveBeenCalled()
      expect(comp.pendingValidations()).toEqual(
        expect.arrayContaining([
          { key: 'validation.sight_reading.figures_required', fieldId: '' },
          { key: 'validation.sight_reading.range_invalid', fieldId: '' },
        ]),
      )
    })
  })

  describe('FretboardSweepExerciseFormComponent', () => {
    it('loads drills, selects one and exposes display labels', async () => {
      const comp = createComponent(FretboardSweepExerciseFormComponent)

      await comp.ngOnInit()
      await nextTick()
      comp.onDrillChange('sweep-1')

      expect(sweepDrillService.getAll).toHaveBeenCalled()
      expect(comp.selectedDrill()).toEqual(SWEEP_DRILL)
      expect(comp.timerLabel(SWEEP_DRILL)).toContain('60 s')
      expect(comp.noteCountLabel(SWEEP_DRILL)).toBe('20 notas')
    })

    it('creates a fretboard sweep exercise with selected drill payload', async () => {
      const comp = createComponent(FretboardSweepExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.onDrillChange('sweep-1')

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'fretboard_sweep',
          payload: { version: 1, sweepDrillId: 'sweep-1' },
        }),
      )
    })

    it('navigates to create and edit sweep drills', () => {
      const comp = createComponent(FretboardSweepExerciseFormComponent)

      comp.goToNewDrill()
      comp.onDrillChange('sweep-1')
      comp.goToEditDrill()

      expect(router.navigate).toHaveBeenCalledWith(['/library/sweep-drills/new'])
      expect(router.navigate).toHaveBeenCalledWith(['/library/sweep-drills', 'sweep-1', 'edit'])
    })
  })

  describe('FretboardNotesExerciseFormComponent', () => {
    it('loads drills, selects one and exposes timer label', async () => {
      const comp = createComponent(FretboardNotesExerciseFormComponent)

      await comp.ngOnInit()
      await nextTick()
      comp.selectedDrillId = 'fretboard-1'

      expect(fretboardDrillService.getAll).toHaveBeenCalled()
      expect(comp.selectedDrill()).toEqual(FRETBOARD_DRILL)
      expect(comp.timerLabel(FRETBOARD_DRILL)).toContain('80 bpm')
    })

    it('creates a fretboard notes exercise with selected drill payload', async () => {
      const comp = createComponent(FretboardNotesExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.selectedDrillId = 'fretboard-1'

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'fretboard_notes',
          payload: { version: 1, fretboardDrillId: 'fretboard-1' },
        }),
      )
    })

    it('does not save without a selected fretboard drill', async () => {
      const comp = createComponent(FretboardNotesExerciseFormComponent)
      fillBaseForm(comp as never)

      await comp.onSave()

      expect(exerciseService.create).not.toHaveBeenCalled()
      expect(comp.pendingValidations()).toContainEqual({
        key: 'exercise.fretboard_notes.drill_required',
        fieldId: 'drill-select',
      })
    })

    it('navigates to create and edit fretboard drills', () => {
      const comp = createComponent(FretboardNotesExerciseFormComponent)

      comp.goToNewDrill()
      comp.selectedDrillId = 'fretboard-1'
      comp.goToEditDrill()

      expect(router.navigate).toHaveBeenCalledWith(['/library/fretboard-drills/new'])
      expect(router.navigate).toHaveBeenCalledWith([
        '/library/fretboard-drills',
        'fretboard-1',
        'edit',
      ])
    })
  })
})
