import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslateService, provideTranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { CagedExerciseFormComponent } from './caged-exercise-form.component'
import { ExerciseService } from '../../../application/exercise.service'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ChordService } from '../../../application/chord.service'
import { ChordFingeringService } from '../../../application/chord-fingering.service'
import { CategoryService } from '../../../application/category.service'
import { MetronomePresetService } from '../../../application/metronome-preset.service'
import type { Exercise } from '../../../domain/exercise'
import type { Chord } from '../../../domain/chord'
import type { ChordFingering } from '../../../domain/chord-fingering'

// This form renders a real ChordDiagramComponent once a chord+fingering is
// selected, which dynamically imports svguitar and calls its real .draw() —
// svguitar's SVG.js renderer needs real browser SVG support jsdom doesn't
// provide (`.attr(...).viewbox is not a function`), surfacing as an
// unhandled rejection that doesn't fail any assertion here but pollutes
// every run. Mirrors chord-diagram.component.spec.ts's own mock exactly.
const chordDiagramApi = {
  chord: vi.fn(() => chordDiagramApi),
  configure: vi.fn(() => chordDiagramApi),
  draw: vi.fn(() => ({ width: 400, height: 400 })),
}
vi.mock('svguitar', () => ({
  OPEN: 'OPEN_SENTINEL',
  SILENT: 'SILENT_SENTINEL',
  BarreChordStyle: { RECTANGLE: 'rectangle', ARC: 'arc' },
  SVGuitarChord: vi.fn().mockImplementation(function SVGuitarChord() {
    return chordDiagramApi
  }),
}))

// ChordDiagramComponent.ngOnChanges kicks off an async render() that awaits
// the dynamic `import('svguitar')` (mocked above) — Angular's zone doesn't
// reliably track that promise, so `fixture.whenStable()` alone can leave it
// pending past the end of a test. It then settles during a *later* test's
// synchronous window, and Vitest attributes the (here harmless, since it's
// against the mock) resolution/rejection to whatever test happens to be
// running then. Flush microtasks directly after any change that renders a
// chord diagram. Same fix chord-diagram.component.spec.ts's own `create()`
// helper already applies.
function flushRender(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

const CATEGORY_NODE = [{ key: 'cat-1', label: 'Technique' }]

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

const FINGERING_DATA = {
  version: 1 as const,
  startFret: 1,
  strings: Array.from({ length: 6 }, () => ({ type: 'open' as const })),
  barre: null,
}

const FINGERING_C: ChordFingering = {
  id: 'f-c',
  chordId: 'chord-a',
  label: 'C shape',
  fingeringData: FINGERING_DATA,
  cagedShape: 'C',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const FINGERING_A: ChordFingering = {
  id: 'f-a',
  chordId: 'chord-a',
  label: 'A shape',
  fingeringData: FINGERING_DATA,
  cagedShape: 'A',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const UNTAGGED_FINGERING: ChordFingering = {
  id: 'f-untagged',
  chordId: 'chord-a',
  label: 'Untagged',
  fingeringData: FINGERING_DATA,
  cagedShape: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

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
  metronomePresetId: null,
  type: 'caged',
  payload: {
    version: 1,
    chordId: 'chord-a',
    selectedShapes: ['C', 'A'],
    sequenceType: 'fixed',
    advanceMode: 'bpm',
    beatsPerShape: 4,
  },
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

function makeRoute(id: string | null = null) {
  return { snapshot: { paramMap: { get: vi.fn().mockReturnValue(id) } } }
}

function fillBaseForm(comp: CagedExerciseFormComponent) {
  comp.form.controls.name.setValue('CAGED exercise')
  comp.form.controls.difficulty.setValue(3)
  comp.form.controls.categoryIds.setValue(CATEGORY_NODE as never)
}

describe('CagedExerciseFormComponent', () => {
  // Pre-resolve the mocked dynamic import once, before any test. Without
  // this, two ChordDiagramComponent instances calling `await
  // import('svguitar')` for the first time in the same tick (e.g. two
  // shapes selected together) can race Vitest's dynamic-import mock
  // substitution — one resolves against the mock, the other against the
  // real module, which jsdom can't render (`.attr(...).viewbox is not a
  // function`) and surfaces as an unhandled rejection attributed to
  // whichever test happens to be running when it settles. Caching the
  // resolved (mocked) module promise up front means every later call
  // shares the same already-settled promise, no race possible.
  beforeAll(async () => {
    await import('svguitar')
  })

  let exerciseService: {
    create: Mock<() => Promise<Exercise>>
    update: Mock<() => Promise<Exercise>>
    getOne: Mock<() => Promise<Exercise>>
  }
  let chordService: {
    search: Mock<() => Promise<Chord[]>>
    getById: Mock<() => Promise<Chord>>
  }
  let chordFingeringService: { getAll: Mock<() => Promise<ChordFingering[]>> }
  let attachmentService: { upload: Mock<() => Promise<void>> }
  let bookRefService: { create: Mock<() => Promise<void>> }
  let router: { navigate: Mock<() => Promise<boolean>> }
  let messageService: { add: Mock }

  beforeEach(() => {
    exerciseService = {
      create: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      update: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      getOne: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
    }
    chordService = {
      search: vi.fn<() => Promise<Chord[]>>().mockResolvedValue([CHORD_A]),
      getById: vi.fn<() => Promise<Chord>>().mockResolvedValue(CHORD_A),
    }
    chordFingeringService = {
      getAll: vi
        .fn<() => Promise<ChordFingering[]>>()
        .mockResolvedValue([FINGERING_C, FINGERING_A, UNTAGGED_FINGERING]),
    }
    attachmentService = { upload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined) }
    bookRefService = { create: vi.fn<() => Promise<void>>().mockResolvedValue(undefined) }
    router = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    messageService = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: ExerciseService, useValue: exerciseService },
        { provide: ChordService, useValue: chordService },
        { provide: ChordFingeringService, useValue: chordFingeringService },
        { provide: AttachmentService, useValue: attachmentService },
        { provide: BookReferenceService, useValue: bookRefService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: makeRoute() },
        { provide: MessageService, useValue: messageService },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(key: string) => string>((key) => key) },
        },
      ],
    })
  })

  function createComponent(): CagedExerciseFormComponent {
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new CagedExerciseFormComponent())
  }

  it('starts with no chord selected and shapes empty', () => {
    const comp = createComponent()
    expect(comp.selectedChord()).toBeNull()
    expect(comp.selectedShapes().size).toBe(0)
    expect(comp.canSave()).toBe(false)
  })

  // Regression guard for the [object Object] bug: p-autoComplete needs
  // optionLabel (PrimeNG v21) to render a selected object's name in its
  // input — the removed `field` prop is silently ignored, not an error, so
  // this can only be caught by actually rendering the component, unlike the
  // rest of this file's tests which instantiate the class directly.
  it('renders the selected chord name in the Acorde input, not [object Object]', async () => {
    // The rest of this file's tests mock TranslateService with just
    // `instant()` (the only method the component class itself calls
    // directly) and never mock CategoryService at all. This test actually
    // renders the full template — including the shared
    // ExerciseFormBaseFieldsComponent, which injects CategoryService
    // directly — and the `| translate` pipe, which needs the real
    // TranslateService, not the hand-rolled mock. Swap/add both for this
    // test only.
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: CategoryService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
        { provide: MetronomePresetService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
      ],
    })

    const fixture = TestBed.createComponent(CagedExerciseFormComponent)
    fixture.detectChanges()
    await fixture.whenStable()

    fixture.componentInstance.onChordSelected({ value: CHORD_A })
    fixture.detectChanges()
    await fixture.whenStable()
    await flushRender()
    const input: HTMLInputElement = fixture.nativeElement.querySelector(
      '#field-chord input[role="combobox"]',
    )
    expect(input.value).toBe(CHORD_A.name)
  })

  // Regression guard for the oversized-diagram bug: .shape-card had
  // min-width but no max-width, so with only one shape selected (nothing
  // else in its flex-wrap row to share space with) app-chord-diagram's
  // width:100% stretched to ~300px instead of the ~72-180px used by every
  // other consumer in the app. jsdom doesn't do real layout, so this can
  // only assert the CSS declaration is present, not the rendered pixel
  // size — see e2e/caged-exercise.spec.ts for the real-browser assertion
  // that actually measures it (confirmed to fail without the fix, ~300px).
  it('caps the shape card width so the chord diagram cannot render oversized', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: CategoryService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
        { provide: MetronomePresetService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
      ],
    })

    const fixture = TestBed.createComponent(CagedExerciseFormComponent)
    fixture.detectChanges()
    await fixture.whenStable()

    fixture.componentInstance.onChordSelected({ value: CHORD_A })
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
    await flushRender()

    const shapeCard: HTMLElement = fixture.nativeElement.querySelector('.shape-card')
    expect(shapeCard).toBeTruthy()
    expect(getComputedStyle(shapeCard).maxWidth).toBe('180px')
  })

  // Regression guard: PrimeNG v21's p-orderlist queries its item template via
  // a content query matching a template reference variable literally named
  // #item (`{ propertyName: "itemTemplate", predicate: ["item"] }` in
  // node_modules/primeng/fesm2022/primeng-orderlist.mjs) — a bare
  // `<ng-template let-letter>` with no #item reference is never found, so
  // itemTemplate stays undefined and the orderlist renders no items at all.
  // Same root-cause class as the [object Object] bug above, different
  // PrimeNG component.
  it('renders the selected shapes as reorderable items when sequenceType is custom', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: CategoryService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
        { provide: MetronomePresetService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
      ],
    })

    const fixture = TestBed.createComponent(CagedExerciseFormComponent)
    fixture.detectChanges()
    await fixture.whenStable()

    fixture.componentInstance.onChordSelected({ value: CHORD_A })
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
    await flushRender()

    // Toggled (and flushed) one at a time rather than back-to-back: two
    // ChordDiagramComponent instances both calling `await
    // import('svguitar')` for the first time in the same tick can race
    // Vitest's dynamic-import mock substitution — see flushRender()'s own
    // comment above.
    fixture.componentInstance.onShapeToggle('C')
    fixture.detectChanges()
    await flushRender()
    fixture.componentInstance.onShapeToggle('A')
    fixture.detectChanges()
    await flushRender()
    fixture.componentInstance.onSequenceTypeChange('custom')
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
    await flushRender()

    const items: NodeListOf<HTMLElement> =
      fixture.nativeElement.querySelectorAll('.p-listbox-option')
    expect(items.length).toBe(2)
    const letters = Array.from(items).map((el) => el.textContent?.trim())
    expect(letters).toEqual(['C', 'A'])
  })

  // Regression guard: sequenceTypeOptions/advanceModeOptions used to resolve
  // their labels once via t.instant() in a class-field initializer — a
  // synchronous read that runs at construction time. provideTranslateService
  // defaults to TranslateNoOpLoader (no translations ever load in this test
  // harness at all, by design — there's no HTTP server to fetch es.json
  // from), so this can't assert the real Spanish text ever appears. What it
  // CAN assert, and what actually distinguishes the bug from the fix: does
  // the button's text update when a translation becomes available *after*
  // construction (setTranslation(), simulating the async-loaded file
  // arriving late, exactly what happens on a real cold page load)? The old
  // t.instant() read is a frozen one-time array value that setTranslation()
  // can never reach; the new `| translate` pipe reactively re-renders on
  // every translation-store change, same as every other label in this file.
  it('updates the sequence-type button text once a translation becomes available after construction', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: CategoryService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
        { provide: MetronomePresetService, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
      ],
    })

    const fixture = TestBed.createComponent(CagedExerciseFormComponent)
    fixture.detectChanges()

    fixture.componentInstance.onChordSelected({ value: CHORD_A })
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    const translate = TestBed.inject(TranslateService)
    translate.setTranslation(
      'es',
      { exercise: { caged: { sequence_custom: 'Orden personalizado' } } },
      true,
    )
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    const sequenceTypeButtons = fixture.nativeElement.querySelector('#field-sequence-type')
    expect(sequenceTypeButtons.textContent).toContain('Orden personalizado')
  })

  // Regression guard: canSave() combines form.valid (a plain, non-signal
  // property read) with selectedChord()/selectedShapes() signal reads via
  // `&&`. Reading canSave() once while form.valid is still false (as the
  // real template's [disabled]="!canSave()" binding does on initial render)
  // must not short-circuit before the signal reads happen — otherwise
  // Angular's computed() permanently tracks zero dependencies and never
  // re-evaluates again, no matter what changes afterwards (caught via a real
  // browser E2E run; this in-memory harness alone doesn't reproduce it
  // because it never reads canSave() this early otherwise).
  it('recovers from an early canSave() read (before the form is valid) once every condition is met', async () => {
    const comp = createComponent()
    expect(comp.canSave()).toBe(false) // read while form is still invalid, chord/shapes empty

    fillBaseForm(comp)
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()
    comp.onShapeToggle('C')

    expect(comp.canSave()).toBe(true)
  })

  it('loads tagged fingerings when a chord is selected and maps them by letter', async () => {
    const comp = createComponent()
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()

    expect(chordFingeringService.getAll).toHaveBeenCalledWith('chord-a')
    expect(comp.shapeFingeringByLetter().get('C')).toEqual(FINGERING_C)
    expect(comp.shapeFingeringByLetter().get('A')).toEqual(FINGERING_A)
    expect(comp.shapeFingeringByLetter().has('G')).toBe(false)
  })

  it('resets shapes and custom order when a new chord is selected', async () => {
    const comp = createComponent()
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()
    comp.onShapeToggle('C')

    comp.onChordSelected({ value: { ...CHORD_A, id: 'chord-b' } })
    expect(comp.selectedShapes().size).toBe(0)
    expect(comp.customOrder()).toEqual([])
  })

  it('clears chord and fingerings on onChordCleared', async () => {
    const comp = createComponent()
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()
    comp.onShapeToggle('C')

    comp.onChordCleared()
    expect(comp.selectedChord()).toBeNull()
    expect(comp.availableFingerings()).toEqual([])
    expect(comp.selectedShapes().size).toBe(0)
    expect(comp.customOrder()).toEqual([])
  })

  it('syncs customOrder when toggling shapes on and off', async () => {
    const comp = createComponent()
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()

    comp.onShapeToggle('C')
    comp.onShapeToggle('A')
    expect(comp.customOrder()).toEqual(['C', 'A'])

    comp.onShapeToggle('C')
    expect(comp.customOrder()).toEqual(['A'])
    expect(comp.selectedShapes().has('C')).toBe(false)
  })

  it('requires a chord and at least one shape to save', async () => {
    const comp = createComponent()
    fillBaseForm(comp)
    expect(comp.canSave()).toBe(false)

    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()
    expect(comp.canSave()).toBe(false)

    comp.onShapeToggle('C')
    expect(comp.canSave()).toBe(true)
  })

  it('does not save when canSave() is false', async () => {
    const comp = createComponent()
    await comp.onSave()
    expect(exerciseService.create).not.toHaveBeenCalled()
  })

  it('creates a caged exercise with sequenceType fixed (omits customOrder) and advanceMode manual (keeps beatsPerShape, issue #561)', async () => {
    const comp = createComponent()
    fillBaseForm(comp)
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()
    comp.onShapeToggle('C')
    comp.onShapeToggle('A')
    comp.advanceMode.set('manual')

    await comp.onSave()

    expect(exerciseService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'caged',
        payload: {
          version: 1,
          chordId: 'chord-a',
          selectedShapes: ['C', 'A'],
          sequenceType: 'fixed',
          advanceMode: 'manual',
          beatsPerShape: 4,
        },
      }),
    )
  })

  it('creates a caged exercise with sequenceType custom (includes customOrder) and advanceMode bpm (includes beatsPerShape)', async () => {
    const comp = createComponent()
    fillBaseForm(comp)
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()
    comp.onShapeToggle('C')
    comp.onShapeToggle('A')
    comp.onSequenceTypeChange('custom')
    comp.onCustomOrderChange(['A', 'C'])
    comp.beatsPerShape.set(8)

    await comp.onSave()

    expect(exerciseService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'caged',
        payload: {
          version: 1,
          chordId: 'chord-a',
          selectedShapes: ['C', 'A'],
          sequenceType: 'custom',
          customOrder: ['A', 'C'],
          advanceMode: 'bpm',
          beatsPerShape: 8,
        },
      }),
    )
  })

  it('prefills chord, shapes and config in edit mode', async () => {
    const comp = createComponent()
    comp.exerciseInput = EXERCISE
    await comp.ngOnInit()

    expect(comp.selectedChord()).toEqual(CHORD_A)
    expect(comp.selectedShapes()).toEqual(new Set(['C', 'A']))
    expect(comp.sequenceType()).toBe('fixed')
    expect(comp.advanceMode()).toBe('bpm')
    expect(comp.beatsPerShape()).toBe(4)
  })

  it('updates an existing exercise on save in edit mode', async () => {
    const comp = createComponent()
    comp.exerciseInput = EXERCISE
    await comp.ngOnInit()
    fillBaseForm(comp)

    await comp.onSave()

    expect(exerciseService.update).toHaveBeenCalledWith(
      'ex-1',
      expect.objectContaining({ type: 'caged' }),
    )
  })

  it('shows an error toast when save fails', async () => {
    exerciseService.create.mockRejectedValue(new Error('boom'))
    const comp = createComponent()
    fillBaseForm(comp)
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()
    comp.onShapeToggle('C')

    await comp.onSave()

    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
  })

  it('navigates to the chord library editor', async () => {
    const comp = createComponent()
    comp.onChordSelected({ value: CHORD_A })
    await Promise.resolve()

    comp.goToChordLibrary()
    expect(router.navigate).toHaveBeenCalledWith(['/library/chords', 'chord-a', 'edit'])
  })
})
