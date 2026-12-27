import { vi, type Mock } from 'vitest'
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
import { SpiderwalkDrillService } from '../../../application/spiderwalk-drill.service'
import { CatalogService } from '../../../application/catalog.service'
import { GuitarProFileService } from '../../../application/guitar-pro-file.service'
import { LooperMediaService } from '../../../application/looper-media.service'
import { ScalesExerciseFormComponent } from './scales-exercise-form.component'
import { DegreeChangesExerciseFormComponent } from './degree-changes-exercise-form.component'
import { StrummingExerciseFormComponent } from './strumming-exercise-form.component'
import { ChordChangesExerciseFormComponent } from './chord-changes-exercise-form.component'
import { ChordProgressionExerciseFormComponent } from './chord-progression-exercise-form.component'
import { SightReadingExerciseFormComponent } from './sight-reading-exercise-form.component'
import { FretboardSweepExerciseFormComponent } from './fretboard-sweep-exercise-form.component'
import { FretboardNotesExerciseFormComponent } from './fretboard-notes-exercise-form.component'
import { GuitarProExerciseFormComponent } from './guitar-pro-exercise-form.component'
import { SpiderwalkExerciseFormComponent } from './spiderwalk-exercise-form.component'
import { LooperExerciseFormComponent } from './looper-exercise-form.component'
import type { Exercise } from '../../../domain/exercise'
import type { CatalogEntry } from '../../../application/catalog.service'
import type { Scale } from '../../../domain/scale'
import type { DegreesDrill } from '../../../domain/degrees-drill'
import type { StrummingPattern } from '../../../domain/strumming-pattern'
import type { Variation } from '../../../domain/variation'
import type { Chord } from '../../../domain/chord'
import type { ChordProgression } from '../../../domain/chord-progression'
import type { SweepDrill } from '../../../domain/sweep-drill'
import type { FretboardDrill } from '../../../domain/fretboard-drill'
import type { SpiderwalkDrill } from '../../../domain/spiderwalk-drill'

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
  instructionsGateRecommended: false,
  type: 'free',
  payload: { version: 1 },
  url: null,
  categories: [{ id: 'cat-1', name: 'Technique', type: 'exercise' }],
  title: null,
  artistComposer: null,
  section: null,
  pieceStatusKey: null,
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
  fingeringsCount: 0,
  cagedShapesCovered: [],
}
const CHORD_B: Chord = {
  id: 'chord-b',
  name: 'G',
  root: 'G',
  quality: 'major',
  difficulty: 1,
  tags: [],
  fingeringsCount: 0,
  cagedShapesCovered: [],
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

const SPIDERWALK_DRILL: SpiderwalkDrill = {
  id: 'sw-1',
  name: 'Chromatic 1-4',
  steps: [
    { finger: 1, fret: 1, string: 6, technique: 'free_picking' },
    { finger: 2, fret: 2, string: 6, technique: 'hammer_on' },
    { finger: 3, fret: 3, string: 5, technique: 'free_picking' },
  ],
  createdAt: '2026-07-16T00:00:00.000Z',
}

const FRETBOARD_DRILL: FretboardDrill = {
  id: 'fretboard-1',
  name: 'Natural notes',
  fretFrom: 1,
  fretTo: 12,
  strings: [1, 2],
  allowedNotes: ['C', 'D', 'E'],
  noteCount: null,
  timer: { mode: 'beat_pulse', bpm: 80 },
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
  return { snapshot: { paramMap: { get: vi.fn().mockReturnValue(id) } } }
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
    create: Mock<() => Promise<Exercise>>
    update: Mock<() => Promise<Exercise>>
    getOne: Mock<() => Promise<Exercise>>
  }
  let attachmentService: { upload: Mock<() => Promise<void>> }
  let bookRefService: { create: Mock<() => Promise<void>> }
  let variationService: {
    getAll: Mock<() => Promise<Variation[]>>
    create: Mock<() => Promise<Variation>>
    update: Mock<() => Promise<Variation>>
    archive: Mock<() => Promise<Variation>>
  }
  let scaleService: {
    getAll: Mock<() => Promise<Scale[]>>
    getById: Mock<() => Promise<Scale>>
  }
  let degreesDrillService: { getAll: Mock<() => Promise<DegreesDrill[]>> }
  let strummingPatternService: {
    getAll: Mock<() => Promise<StrummingPattern[]>>
    getById: Mock<() => Promise<StrummingPattern>>
    create: Mock<() => Promise<StrummingPattern>>
  }
  let chordService: {
    search: Mock<() => Promise<Chord[]>>
  }
  let chordProgressionService: {
    getAll: Mock<() => Promise<ChordProgression[]>>
    create: Mock<() => Promise<ChordProgression>>
  }
  let sweepDrillService: { getAll: Mock<() => Promise<SweepDrill[]>> }
  let fretboardDrillService: { getAll: Mock<() => Promise<FretboardDrill[]>> }
  let spiderwalkDrillService: { getAll: Mock<() => Promise<SpiderwalkDrill[]>> }
  let catalogService: { getValues: Mock<() => Promise<CatalogEntry[]>> }
  let guitarProFileService: {
    upload: Mock<() => Promise<{ filePath: string; originalFilename: string; url: string }>>
  }
  let looperMediaService: {
    upload: Mock<() => Promise<{ filePath: string; originalFilename: string; url: string }>>
  }
  let router: { navigate: Mock<() => Promise<boolean>> }
  let messageService: { add: Mock }
  let confirmationService: { confirm: Mock }

  beforeEach(() => {
    exerciseService = {
      create: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      update: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      getOne: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
    }
    attachmentService = { upload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined) }
    bookRefService = { create: vi.fn<() => Promise<void>>().mockResolvedValue(undefined) }
    variationService = {
      getAll: vi.fn<() => Promise<Variation[]>>().mockResolvedValue([VARIATION]),
      create: vi.fn<() => Promise<Variation>>().mockResolvedValue(VARIATION),
      update: vi.fn<() => Promise<Variation>>().mockResolvedValue(VARIATION),
      archive: vi.fn<() => Promise<Variation>>().mockResolvedValue(VARIATION),
    }
    scaleService = {
      getAll: vi.fn<() => Promise<Scale[]>>().mockResolvedValue([SCALE]),
      getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE),
    }
    degreesDrillService = {
      getAll: vi.fn<() => Promise<DegreesDrill[]>>().mockResolvedValue([DRILL]),
    }
    strummingPatternService = {
      getAll: vi.fn<() => Promise<StrummingPattern[]>>().mockResolvedValue([PATTERN]),
      getById: vi.fn<() => Promise<StrummingPattern>>().mockResolvedValue(PATTERN),
      create: vi.fn<() => Promise<StrummingPattern>>().mockResolvedValue({
        ...PATTERN,
        id: 'pattern-created',
      }),
    }
    chordService = {
      search: vi.fn<() => Promise<Chord[]>>().mockResolvedValue([CHORD_A, CHORD_B]),
    }
    chordProgressionService = {
      getAll: vi.fn<() => Promise<ChordProgression[]>>().mockResolvedValue([PROGRESSION]),
      create: vi.fn<() => Promise<ChordProgression>>().mockResolvedValue({
        ...PROGRESSION,
        id: 'progression-created',
      }),
    }
    sweepDrillService = {
      getAll: vi.fn<() => Promise<SweepDrill[]>>().mockResolvedValue([SWEEP_DRILL]),
    }
    fretboardDrillService = {
      getAll: vi.fn<() => Promise<FretboardDrill[]>>().mockResolvedValue([FRETBOARD_DRILL]),
    }
    spiderwalkDrillService = {
      getAll: vi.fn<() => Promise<SpiderwalkDrill[]>>().mockResolvedValue([SPIDERWALK_DRILL]),
    }
    catalogService = {
      getValues: vi.fn<() => Promise<CatalogEntry[]>>().mockResolvedValue([
        { key: 'reading', i18nKey: 'catalog.repertoire_status.reading', sortOrder: 1 },
        { key: 'tempo', i18nKey: 'catalog.repertoire_status.tempo', sortOrder: 2 },
      ]),
    }
    guitarProFileService = {
      upload: vi
        .fn<() => Promise<{ filePath: string; originalFilename: string; url: string }>>()
        .mockResolvedValue({
          filePath: '/uploads/exercises/ex-1/song.gp5',
          originalFilename: 'song.gp5',
          url: '/uploads/exercises/ex-1/song.gp5',
        }),
    }
    looperMediaService = {
      upload: vi
        .fn<() => Promise<{ filePath: string; originalFilename: string; url: string }>>()
        .mockResolvedValue({
          filePath: '/uploads/exercises/ex-1/riff.mp3',
          originalFilename: 'riff.mp3',
          url: '/uploads/exercises/ex-1/riff.mp3',
        }),
    }
    router = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    messageService = { add: vi.fn() }
    confirmationService = { confirm: vi.fn() }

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
        { provide: SpiderwalkDrillService, useValue: spiderwalkDrillService },
        { provide: CatalogService, useValue: catalogService },
        { provide: GuitarProFileService, useValue: guitarProFileService },
        { provide: LooperMediaService, useValue: looperMediaService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: makeRoute() },
        { provide: MessageService, useValue: messageService },
        { provide: ConfirmationService, useValue: confirmationService },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(key: string) => string>((key) => key) },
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
    it('searches, selects, removes and fingers chords in the random-mode pool', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)

      comp.searchChords({ query: 'a' })
      await Promise.resolve()
      comp.onChordSelected({ value: CHORD_A })
      comp.onChordSelected({ value: CHORD_B })
      comp.onFingeringChange('chord-a', 'fingering-a')

      expect(comp.chordSearchResults()).toEqual([CHORD_A, CHORD_B])
      expect(comp.selectedChords()).toEqual([
        { chordId: 'chord-a', fingeringId: 'fingering-a' },
        { chordId: 'chord-b', fingeringId: null },
      ])

      comp.onChordRemoved({ value: CHORD_B })
      expect(comp.selectedChords()).toEqual([{ chordId: 'chord-a', fingeringId: 'fingering-a' }])
      expect(comp.form.controls.chordCount.value).toBe(1)
    })

    it('migrates chords between pool and sequence when toggling generation mode', () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)
      comp.onChordSelected({ value: CHORD_A })
      comp.onChordSelected({ value: CHORD_B })
      comp.onFingeringChange('chord-a', 'fingering-a')

      comp.onGenerationModeChange('fixed')
      expect(comp.fixedChordSequence()).toEqual([
        { chordId: 'chord-a', fingeringId: 'fingering-a' },
        { chordId: 'chord-b', fingeringId: null },
      ])

      // Simulate the sequence editor reporting a repeated chord with a different fingering
      comp.onFixedSequenceChange([
        { chordId: 'chord-a', fingeringId: 'fingering-a' },
        { chordId: 'chord-b', fingeringId: null },
        { chordId: 'chord-a', fingeringId: 'fingering-x' },
      ])

      comp.onGenerationModeChange('random')
      // Dedupe keeps the FIRST occurrence's fingering ('fingering-a', not 'fingering-x')
      expect(comp.selectedChords()).toEqual([
        { chordId: 'chord-a', fingeringId: 'fingering-a' },
        { chordId: 'chord-b', fingeringId: null },
      ])
    })

    it('loads a chord progression into the pool in random mode', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)

      comp.openProgressionPicker()
      comp.searchProgressions({ query: 'am' })
      await Promise.resolve()
      await comp.onProgressionSelected({ value: PROGRESSION })

      expect(comp.progressionSearchResults()).toEqual([PROGRESSION])
      expect(comp.selectedChords()).toEqual(PROGRESSION.chords)
      expect(comp.sourceProgressionId()).toBe('progression-1')
      expect(comp.loadingFromProgression()).toBe(false)
    })

    it('loads a chord progression into the fixed sequence, preserving repeats', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)
      comp.form.controls.generationMode.setValue('fixed')

      const repeated: ChordProgression = {
        ...PROGRESSION,
        chords: [
          { chordId: 'chord-a', fingeringId: null },
          { chordId: 'chord-b', fingeringId: 'fingering-b' },
          { chordId: 'chord-a', fingeringId: 'fingering-a' },
        ],
      }

      comp.openProgressionPicker()
      await comp.onProgressionSelected({ value: repeated })

      expect(comp.fixedChordSequence()).toEqual(repeated.chords)
      expect(comp.form.controls.chordCount.value).toBe(3)
      expect(comp.sourceProgressionId()).toBe('progression-1')
    })

    it('creates a chord changes exercise with a fixed sequence (repeats, per-position fingering)', async () => {
      const comp = createComponent(ChordChangesExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.form.controls.generationMode.setValue('fixed')
      comp.onFixedSequenceChange([
        { chordId: 'chord-a', fingeringId: 'fingering-a' },
        { chordId: 'chord-b', fingeringId: null },
        { chordId: 'chord-a', fingeringId: 'fingering-b' },
      ])

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'chord_changes',
          payload: expect.objectContaining({
            version: 1,
            chords: [],
            generationMode: 'fixed',
            sequence: [
              { chordId: 'chord-a', fingeringId: 'fingering-a' },
              { chordId: 'chord-b', fingeringId: null },
              { chordId: 'chord-a', fingeringId: 'fingering-b' },
            ],
          }),
        }),
      )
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
          payload: { version: 1, overrides: { beatsPerChord: 2, sequenceLength: 6 } },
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

  describe('SpiderwalkExerciseFormComponent', () => {
    it('loads drills, selects one and exposes summary labels', async () => {
      const comp = createComponent(SpiderwalkExerciseFormComponent)

      await comp.ngOnInit()
      await nextTick()
      comp.onDrillChange('sw-1')

      expect(spiderwalkDrillService.getAll).toHaveBeenCalled()
      expect(comp.selectedDrill()).toEqual(SPIDERWALK_DRILL)
      expect(comp.fretRangeLabel()).toBe('1–3')
      expect(comp.stringCountLabel()).toBe('2 library.spiderwalk_drill.strings_label')
      expect(comp.stepCountLabel()).toBe('3 library.spiderwalk_drill.steps_label')
    })

    it('creates a spiderwalk exercise with selected drill payload', async () => {
      const comp = createComponent(SpiderwalkExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.onDrillChange('sw-1')

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'spiderwalk',
          payload: { version: 1, spiderwalkDrillId: 'sw-1' },
        }),
      )
    })

    it('navigates to create and edit spiderwalk drills', () => {
      const comp = createComponent(SpiderwalkExerciseFormComponent)

      comp.goToNewDrill()
      comp.onDrillChange('sw-1')
      comp.goToEditDrill()

      expect(router.navigate).toHaveBeenCalledWith(['/library/spiderwalk-drills/new'])
      expect(router.navigate).toHaveBeenCalledWith(['/library/spiderwalk-drills', 'sw-1', 'edit'])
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

  describe('GuitarProExerciseFormComponent', () => {
    const GUITAR_PRO_EXERCISE: Exercise = {
      ...EXERCISE,
      type: 'guitar_pro',
      pieceStatusKey: 'tempo',
      payload: {
        version: 1,
        filePath: '/uploads/exercises/ex-1/song.gp5',
        originalFilename: 'song.gp5',
        trackIndex: 2,
        artist: 'Nightwish',
        // no `url` — keeps this test from triggering a real AlphaTab parse
      },
    }

    it('loads the piece-status catalog options', async () => {
      const comp = createComponent(GuitarProExerciseFormComponent)

      await comp.ngOnInit()
      await nextTick()

      expect(catalogService.getValues).toHaveBeenCalledWith('repertoire_status')
      expect(comp.statusOptions()).toEqual([
        { value: '', labelKey: 'exercise.status_none' },
        { value: 'reading', labelKey: 'catalog.repertoire_status.reading' },
        { value: 'tempo', labelKey: 'catalog.repertoire_status.tempo' },
      ])
    })

    it('gates canSave on having a file, even with an otherwise-valid form', async () => {
      const comp = createComponent(GuitarProExerciseFormComponent)
      await comp.ngOnInit()
      fillBaseForm(comp as never)

      expect(comp.canSave()).toBe(false)
      expect(comp.hasFile()).toBe(false)
    })

    it('reports the missing-file validation once touched', async () => {
      const comp = createComponent(GuitarProExerciseFormComponent)
      await comp.ngOnInit()
      fillBaseForm(comp as never)

      await comp.onSave()

      expect(exerciseService.create).not.toHaveBeenCalled()
      expect(comp.pendingValidations()).toContainEqual({
        key: 'validation.guitar_pro.file_required',
        fieldId: 'gp-file',
      })
    })

    it('prefills artist, status, and track index from an existing exercise', async () => {
      exerciseService.getOne.mockResolvedValue(GUITAR_PRO_EXERCISE)
      const comp = createComponent(GuitarProExerciseFormComponent)
      comp.exerciseInput = GUITAR_PRO_EXERCISE

      await comp.ngOnInit()
      await nextTick()

      expect(comp.artist()).toBe('Nightwish')
      expect(comp.pieceStatusKey()).toBe('tempo')
      expect(comp.trackIndex()).toBe(2)
      expect(comp.hasFile()).toBe(true)
      expect(comp.fileName()).toBe('song.gp5')
    })

    it('updates an existing exercise without re-uploading when no new file is staged', async () => {
      exerciseService.getOne.mockResolvedValue(GUITAR_PRO_EXERCISE)
      const comp = createComponent(GuitarProExerciseFormComponent)
      comp.exerciseInput = GUITAR_PRO_EXERCISE
      await comp.ngOnInit()
      await nextTick()
      fillBaseForm(comp as never)

      await comp.onSave()

      expect(guitarProFileService.upload).not.toHaveBeenCalled()
      expect(exerciseService.update).toHaveBeenCalledWith(
        'ex-1',
        expect.objectContaining({
          type: 'guitar_pro',
          payload: {
            version: 1,
            filePath: '/uploads/exercises/ex-1/song.gp5',
            originalFilename: 'song.gp5',
            trackIndex: 2,
            artist: 'Nightwish',
          },
        }),
      )
      expect(router.navigate).toHaveBeenCalledWith(['/exercises'])
    })
  })

  describe('LooperExerciseFormComponent', () => {
    const SEGMENT_A = { label: 'Intro', start: 0, end: 10, repeatCount: 3, playbackRate: 1 }
    const SEGMENT_B = {
      label: null,
      start: 10,
      end: 20,
      repeatCount: 'infinite' as const,
      playbackRate: 0.75,
    }

    const LOOPER_EXERCISE: Exercise = {
      ...EXERCISE,
      type: 'looper',
      payload: {
        version: 1,
        mediaSource: {
          origin: 'uploaded',
          mediaKind: 'audio',
          filePath: '/uploads/exercises/ex-1/riff.mp3',
          url: '/uploads/exercises/ex-1/riff.mp3',
        },
        segments: [SEGMENT_A, SEGMENT_B],
      },
    }

    function fakeFile(name = 'riff.mp3'): File {
      return new File(['fake bytes'], name)
    }

    function fakeMediaEl(currentTime: number) {
      return { nativeElement: { currentTime } }
    }

    function fakeYoutubePlayer(currentTime = 0) {
      return {
        getCurrentTime: vi.fn(() => currentTime),
        seekTo: vi.fn(),
        pauseVideo: vi.fn(),
        destroy: vi.fn(),
      }
    }

    it('starts with the uploaded origin, video kind, and no segments', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      expect(comp.mediaOrigin()).toBe('uploaded')
      expect(comp.mediaKind()).toBe('video')
      expect(comp.segments()).toEqual([])
      expect(comp.selectedSegmentIndex()).toBeNull()
      expect(comp.hasMediaSource()).toBe(false)
    })

    it('addSegment() on an empty list uses sensible defaults and auto-selects it', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.addSegment()
      expect(comp.segments()).toEqual([
        { label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 },
      ])
      expect(comp.selectedSegmentIndex()).toBe(0)
    })

    it('addSegment() copies fields from the previous segment, starting where it ended', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.segments.set([SEGMENT_A])
      comp.addSegment()
      expect(comp.segments()[1]).toEqual({
        label: null,
        start: 10,
        end: 20,
        repeatCount: 3,
        playbackRate: 1,
      })
      expect(comp.selectedSegmentIndex()).toBe(1)
    })

    it('removeSegment() on the selected segment selects the one now occupying its index', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.segments.set([SEGMENT_A, SEGMENT_B, { ...SEGMENT_A, label: 'Solo' }])
      comp.selectSegment(1)

      comp.removeSegment(1, { stopPropagation: () => {} } as Event)

      expect(comp.segments()).toHaveLength(2)
      expect(comp.selectedSegmentIndex()).toBe(1)
      expect(comp.selectedSegment()?.label).toBe('Solo')
    })

    it('removeSegment() on the only remaining segment clears the selection', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.segments.set([SEGMENT_A])
      comp.selectSegment(0)

      comp.removeSegment(0, { stopPropagation: () => {} } as Event)

      expect(comp.segments()).toEqual([])
      expect(comp.selectedSegmentIndex()).toBeNull()
    })

    it('onSegmentDropped() keeps the panel pinned to the same segment across reorder', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.segments.set([SEGMENT_A, SEGMENT_B])
      comp.selectSegment(0)

      comp.onSegmentDropped({ previousIndex: 0, currentIndex: 1 } as never)

      expect(comp.selectedSegment()).toEqual(SEGMENT_A)
      expect(comp.selectedSegmentIndex()).toBe(1)
    })

    it('onSegmentStartChange() bumps end forward when start would land on/past it', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.segments.set([{ ...SEGMENT_A }])
      comp.selectSegment(0)

      comp.onSegmentStartChange(10)

      expect(comp.segments()[0]).toEqual({ ...SEGMENT_A, start: 10, end: 11 })
    })

    it('onSegmentEndChange() ignores a value <= start', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.segments.set([{ ...SEGMENT_A }])
      comp.selectSegment(0)

      comp.onSegmentEndChange(0)

      expect(comp.segments()[0].end).toBe(10)
    })

    it('onSegmentInfiniteToggle() switches repeatCount between "infinite" and a default of 3', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.segments.set([{ ...SEGMENT_A }])
      comp.selectSegment(0)

      comp.onSegmentInfiniteToggle(true)
      expect(comp.segments()[0].repeatCount).toBe('infinite')

      comp.onSegmentInfiniteToggle(false)
      expect(comp.segments()[0].repeatCount).toBe(3)
    })

    it('onOriginChange() clears every other origin field', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.externalUrlText.set('https://example.com/riff.mp3')
      comp.youtubeUrlText.set('https://youtu.be/abc')
      comp.youtubeUrlError.set(true)

      comp.onOriginChange('youtube')

      expect(comp.externalUrlText()).toBe('')
      expect(comp.youtubeUrlText()).toBe('')
      expect(comp.youtubeUrlError()).toBe(false)
    })

    it('hasMediaSource() reflects each origin correctly', () => {
      const comp = createComponent(LooperExerciseFormComponent)

      comp.onOriginChange('external_url')
      expect(comp.hasMediaSource()).toBe(false)
      comp.externalUrlText.set('not a url')
      expect(comp.hasMediaSource()).toBe(false)
      comp.externalUrlText.set('https://example.com/riff.mp3')
      expect(comp.hasMediaSource()).toBe(true)

      comp.onOriginChange('youtube')
      expect(comp.hasMediaSource()).toBe(false)
      comp.youtubeUrlText.set('https://vimeo.com/123')
      expect(comp.hasMediaSource()).toBe(false)
      comp.youtubeUrlText.set('https://youtu.be/abc123')
      expect(comp.hasMediaSource()).toBe(true)
    })

    it('onYoutubeUrlBlur() flags an unrecognized URL shape', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      comp.onOriginChange('youtube')
      comp.youtubeUrlText.set('https://vimeo.com/123')

      comp.onYoutubeUrlBlur()

      expect(comp.youtubeUrlError()).toBe(true)
    })

    it('canSave() is false with no Media Source or no segments, even with a valid base form', () => {
      const comp = createComponent(LooperExerciseFormComponent)
      fillBaseForm(comp as never)
      expect(comp.canSave()).toBe(false)

      comp.onOriginChange('external_url')
      comp.externalUrlText.set('https://example.com/riff.mp3')
      expect(comp.canSave()).toBe(false)

      comp.segments.set([SEGMENT_A])
      expect(comp.canSave()).toBe(true)
    })

    it('creates an external_url looper exercise without touching LooperMediaService', async () => {
      const comp = createComponent(LooperExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.onOriginChange('external_url')
      comp.mediaKind.set('audio')
      comp.externalUrlText.set('https://example.com/riff.mp3')
      comp.segments.set([SEGMENT_A])

      await comp.onSave()

      expect(looperMediaService.upload).not.toHaveBeenCalled()
      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: {
              origin: 'external_url',
              mediaKind: 'audio',
              url: 'https://example.com/riff.mp3',
            },
            segments: [SEGMENT_A],
          },
        }),
      )
      expect(router.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    it('creates an uploaded looper exercise by creating first, then uploading, then patching the payload', async () => {
      const comp = createComponent(LooperExerciseFormComponent)
      fillBaseForm(comp as never)
      comp.mediaKind.set('audio')
      comp.onFileSelected({ target: { files: [fakeFile()] } } as unknown as Event)
      comp.segments.set([SEGMENT_A])

      await comp.onSave()

      expect(exerciseService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: { origin: 'uploaded', mediaKind: 'audio', filePath: '' },
            segments: [SEGMENT_A],
          },
        }),
      )
      expect(looperMediaService.upload).toHaveBeenCalledWith('ex-1', 'audio', expect.any(File))
      expect(exerciseService.update).toHaveBeenCalledWith(
        'ex-1',
        expect.objectContaining({
          payload: {
            version: 1,
            mediaSource: {
              origin: 'uploaded',
              mediaKind: 'audio',
              filePath: '/uploads/exercises/ex-1/riff.mp3',
            },
            segments: [SEGMENT_A],
          },
        }),
      )
    })

    it('does not save without a Media Source or without segments', async () => {
      const comp = createComponent(LooperExerciseFormComponent)
      fillBaseForm(comp as never)

      await comp.onSave()

      expect(exerciseService.create).not.toHaveBeenCalled()
      expect(comp.pendingValidations()).toContainEqual({
        key: 'validation.looper.media_source_required',
        fieldId: 'media-source-section',
      })
      expect(comp.pendingValidations()).toContainEqual({
        key: 'validation.looper.segments_required',
        fieldId: '',
      })
    })

    it('prefills origin, media kind, and segments from an existing uploaded exercise', async () => {
      exerciseService.getOne.mockResolvedValue(LOOPER_EXERCISE)
      const comp = createComponent(LooperExerciseFormComponent)
      comp.exerciseInput = LOOPER_EXERCISE

      await comp.ngOnInit()

      expect(comp.mediaOrigin()).toBe('uploaded')
      expect(comp.mediaKind()).toBe('audio')
      expect(comp.fileDisplayName()).toBe('riff.mp3')
      expect(comp.segments()).toEqual([SEGMENT_A, SEGMENT_B])
      expect(comp.selectedSegmentIndex()).toBe(0)
    })

    it('updates an existing exercise without re-uploading when no new file is staged', async () => {
      exerciseService.getOne.mockResolvedValue(LOOPER_EXERCISE)
      const comp = createComponent(LooperExerciseFormComponent)
      comp.exerciseInput = LOOPER_EXERCISE
      await comp.ngOnInit()
      fillBaseForm(comp as never)

      await comp.onSave()

      expect(looperMediaService.upload).not.toHaveBeenCalled()
      expect(exerciseService.update).toHaveBeenCalledWith(
        'ex-1',
        expect.objectContaining({
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: {
              origin: 'uploaded',
              mediaKind: 'audio',
              filePath: '/uploads/exercises/ex-1/riff.mp3',
            },
            segments: [SEGMENT_A, SEGMENT_B],
          },
        }),
      )
      expect(router.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    describe('media preview (ADR-0052)', () => {
      it('has no preview until a file is staged or an existing one loads', () => {
        const comp = createComponent(LooperExerciseFormComponent)
        expect(comp.previewUrl()).toBeNull()
      })

      it('prefills the preview url from an existing uploaded exercise', async () => {
        exerciseService.getOne.mockResolvedValue(LOOPER_EXERCISE)
        const comp = createComponent(LooperExerciseFormComponent)
        comp.exerciseInput = LOOPER_EXERCISE

        await comp.ngOnInit()

        expect(comp.previewUrl()).toBe('/uploads/exercises/ex-1/riff.mp3')
      })

      it('creates a Blob URL for a newly staged file and revokes the previous one on replacement', () => {
        const createSpy = vi
          .spyOn(URL, 'createObjectURL')
          .mockReturnValueOnce('blob:one')
          .mockReturnValueOnce('blob:two')
        const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

        const comp = createComponent(LooperExerciseFormComponent)
        comp.onFileSelected({ target: { files: [fakeFile('a.mp3')] } } as unknown as Event)
        expect(comp.previewUrl()).toBe('blob:one')
        expect(createSpy).toHaveBeenCalledTimes(1)

        comp.onFileSelected({ target: { files: [fakeFile('b.mp3')] } } as unknown as Event)
        expect(revokeSpy).toHaveBeenCalledWith('blob:one')
        expect(comp.previewUrl()).toBe('blob:two')

        createSpy.mockRestore()
        revokeSpy.mockRestore()
      })

      it('onOriginChange() clears the preview (both the existing url and any staged blob)', () => {
        const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:one')

        const comp = createComponent(LooperExerciseFormComponent)
        comp.onFileSelected({ target: { files: [fakeFile()] } } as unknown as Event)
        expect(comp.previewUrl()).toBe('blob:one')

        comp.onOriginChange('external_url')

        expect(revokeSpy).toHaveBeenCalledWith('blob:one')
        expect(comp.previewUrl()).toBeNull()

        vi.restoreAllMocks()
      })

      it('markStartHere() writes the floored current playback position into the selected segment, clamped like a manual edit', () => {
        const comp = createComponent(LooperExerciseFormComponent)
        comp.segments.set([{ ...SEGMENT_A }])
        comp.selectSegment(0)
        Object.assign(comp, { previewMediaEl: fakeMediaEl(4.9) })

        comp.markStartHere()

        expect(comp.segments()[0].start).toBe(4)
      })

      it('markEndHere() ignores a captured position at or before the current start', () => {
        const comp = createComponent(LooperExerciseFormComponent)
        comp.segments.set([{ ...SEGMENT_A, start: 5, end: 10 }])
        comp.selectSegment(0)
        Object.assign(comp, { previewMediaEl: fakeMediaEl(3.2) })

        comp.markEndHere()

        expect(comp.segments()[0].end).toBe(10)
      })

      it('markStartHere()/markEndHere() are no-ops without a selected segment', () => {
        const comp = createComponent(LooperExerciseFormComponent)
        Object.assign(comp, { previewMediaEl: fakeMediaEl(4) })

        comp.markStartHere()
        comp.markEndHere()

        expect(comp.segments()).toEqual([])
      })

      it('selectSegment() seeks the preview element to the newly-selected segment start', () => {
        const comp = createComponent(LooperExerciseFormComponent)
        comp.segments.set([SEGMENT_A, SEGMENT_B])
        const media = fakeMediaEl(0)
        Object.assign(comp, { previewMediaEl: media })

        comp.selectSegment(1)

        expect(media.nativeElement.currentTime).toBe(SEGMENT_B.start)
      })

      describe('external_url origin', () => {
        it('previewUrl() reflects the typed URL once it is a well-formed http(s) URL', () => {
          const comp = createComponent(LooperExerciseFormComponent)
          comp.onOriginChange('external_url')

          expect(comp.previewUrl()).toBeNull()

          comp.externalUrlText.set('not-a-url')
          expect(comp.previewUrl()).toBeNull()

          comp.externalUrlText.set('https://host/riff.mp3')
          expect(comp.previewUrl()).toBe('https://host/riff.mp3')
        })

        it('markStartHere()/selectSegment() read/seek the same native element as uploaded', () => {
          const comp = createComponent(LooperExerciseFormComponent)
          comp.onOriginChange('external_url')
          comp.segments.set([{ ...SEGMENT_A }, SEGMENT_B])
          comp.selectSegment(0)
          const media = fakeMediaEl(7.8)
          Object.assign(comp, { previewMediaEl: media })

          comp.markStartHere()
          expect(comp.segments()[0].start).toBe(7)

          comp.selectSegment(1)
          expect(media.nativeElement.currentTime).toBe(SEGMENT_B.start)
        })
      })

      describe('youtube origin (preview extension, ADR-0052 follow-up)', () => {
        it('markStartHere()/markEndHere() read the position via getCurrentTime(), floored', () => {
          const comp = createComponent(LooperExerciseFormComponent)
          comp.onOriginChange('youtube')
          comp.segments.set([{ ...SEGMENT_A, start: 0, end: 20 }])
          comp.selectSegment(0)
          const player = fakeYoutubePlayer(12.9)
          Object.assign(comp, { previewYoutubePlayer: player })

          comp.markStartHere()

          expect(comp.segments()[0].start).toBe(12)
        })

        it('selectSegment() seeks via seekTo() rather than touching a native element', () => {
          const comp = createComponent(LooperExerciseFormComponent)
          comp.onOriginChange('youtube')
          comp.segments.set([SEGMENT_A, SEGMENT_B])
          const player = fakeYoutubePlayer(0)
          Object.assign(comp, { previewYoutubePlayer: player })

          comp.selectSegment(1)

          expect(player.seekTo).toHaveBeenCalledWith(SEGMENT_B.start, true)
        })

        it('markStartHere()/markEndHere() are no-ops before the preview player exists', () => {
          const comp = createComponent(LooperExerciseFormComponent)
          comp.onOriginChange('youtube')
          comp.segments.set([{ ...SEGMENT_A }])
          comp.selectSegment(0)

          expect(() => {
            comp.markStartHere()
            comp.markEndHere()
          }).not.toThrow()
          expect(comp.segments()[0]).toEqual(SEGMENT_A)
        })

        it('ngOnDestroy() destroys the preview player', () => {
          const comp = createComponent(LooperExerciseFormComponent)
          comp.onOriginChange('youtube')
          const player = fakeYoutubePlayer()
          Object.assign(comp, { previewYoutubePlayer: player })

          comp.ngOnDestroy()

          expect(player.destroy).toHaveBeenCalled()
        })
      })
    })
  })
})
