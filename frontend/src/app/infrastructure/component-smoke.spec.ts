import { vi, type Mock } from 'vitest'
import {
  ChangeDetectorRef,
  ElementRef,
  EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { PracticeService } from '../application/practice.service'
import { TemplateService } from '../application/template.service'
import { BookReferenceService } from '../application/book-reference.service'
import { UserSettingsService } from '../application/user-settings.service'
import { SweepDrillService } from '../application/sweep-drill.service'
import { DegreesDrillService } from '../application/degrees-drill.service'
import { ScaleService } from '../application/scale.service'
import { ScaleTypeService } from '../application/scale-type.service'
import { StrummingPatternService } from '../application/strumming-pattern.service'
import { ChordService } from '../application/chord.service'
import { ChordFingeringService } from '../application/chord-fingering.service'
import { FretboardDrillService } from '../application/fretboard-drill.service'
import { ChecklistTemplateService } from '../application/checklist-template.service'
import { BookService } from '../application/book.service'
import { CategoryService } from '../application/category.service'
import { CatalogService } from '../application/catalog.service'
import { CountdownTimerService } from './shared/countdown-timer.service'
import { NoteSequencePlayerService } from './shared/note-sequence-player.service'
import { PracticeExecutionPageComponent } from './practices/practice-execution-page.component'
import { BulkGenerateDialogComponent } from './practices/bulk-generate-dialog.component'
import { BulkDiscardDialogComponent } from './practices/bulk-discard-dialog.component'
import { SingleDateGenerateDialogComponent } from './practices/single-date-generate-dialog.component'
import { SightReadingExecutionComponent } from './exercise-types/sight-reading-execution.component'
import { FretboardSweepExecutionComponent } from './exercise-types/fretboard-sweep-execution.component'
import { ChordChangesExecutionComponent } from './exercise-types/chord-changes-execution.component'
import { ChordProgressionExecutionComponent } from './exercise-types/chord-progression-execution.component'
import { DegreeChangesExecutionComponent } from './exercise-types/degree-changes-execution.component'
import { FretboardNotesExecutionComponent } from './exercises/fretboard-notes-execution.component'
import { FreeExecutionComponent } from './exercise-types/free-execution.component'
import { StrummingExecutionComponent } from './exercise-types/strumming-execution.component'
import { ScalesExecutionComponent } from './exercises/scales-execution.component'
import { RepertoireExecutionComponent } from './exercise-types/repertoire-execution.component'
import { GuitarProExecutionComponent } from './exercise-types/guitar-pro-execution.component'
import { ExerciseFormComponent } from './exercises/exercise-form.component'
import { GuitarProExerciseFormComponent } from './exercises/forms/guitar-pro-exercise-form.component'
import { ChecklistTemplateFormPageComponent } from './library/checklist-template-form-page.component'
import { LibraryBookFormPageComponent } from './library/library-book-form-page.component'
import { LibraryChordFormPageComponent } from './library/library-chord-form-page.component'
import { LibraryScaleFormPageComponent } from './library/library-scale-form-page.component'
import { LibraryScaleTypeFormPageComponent } from './library/library-scale-type-form-page.component'
import { LibrarySweepDrillFormPageComponent } from './library/library-sweep-drill-form-page.component'
import { LibraryFretboardDrillFormPageComponent } from './library/library-fretboard-drill-form-page.component'
import { LibraryDegreesDrillFormPageComponent } from './library/library-degrees-drill-form-page.component'
import { SweepDrillFormComponent } from './library/sweep-drill-form.component'
import { FretboardDrillFormComponent } from './library/fretboard-drill-form.component'
import { DegreesDrillFormComponent } from './library/degrees-drill-form.component'
import { ChordProgressionFormComponent } from './library/chord-progression-form.component'
import { StrummingPatternFormComponent } from './library/strumming-pattern-form.component'
import { SettingsPageComponent } from './settings/settings-page.component'

type ComponentCtor = new () => unknown

const asyncMock = (value: unknown) =>
  vi.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue(value)

const serviceMock = {
  get: asyncMock({ keybindings: null }),
  getAll: asyncMock([]),
  getOne: asyncMock(null),
  getById: asyncMock(null),
  getByDate: asyncMock([]),
  getUnscheduled: asyncMock([]),
  getLabels: asyncMock([]),
  getTags: asyncMock([]),
  getValues: asyncMock([]),
  getByExercise: asyncMock([]),
  search: asyncMock([]),
  create: asyncMock({ id: 'created' }),
  update: asyncMock({ id: 'updated' }),
  delete: asyncMock(undefined),
  archive: asyncMock({ id: 'archived' }),
  duplicate: asyncMock({ id: 'duplicate' }),
  generate: asyncMock([{ id: 'generated' }]),
  start: asyncMock({ id: 'started' }),
  regenerate: asyncMock({ id: 'regenerated' }),
  discard: asyncMock(undefined),
  schedule: asyncMock({ id: 'scheduled' }),
  updateKeybindings: asyncMock({ keybindings: null }),
  addFingering: asyncMock({ id: 'fingering' }),
  updateFingering: asyncMock({ id: 'fingering' }),
  deleteFingering: asyncMock(undefined),
  reorderFingerings: asyncMock(undefined),
  countPendingByRange: asyncMock({ count: 0 }),
  discardPendingByRange: asyncMock(undefined),
  getPending: asyncMock([]),
  getHistory: asyncMock({ items: [], total: 0, page: 1, pageSize: 20 }),
  pause: asyncMock(undefined),
  resume: asyncMock(undefined),
  execute: asyncMock({ id: 'practice' }),
  skip: asyncMock({ id: 'practice' }),
  complete: asyncMock({ id: 'practice' }),
  endRest: asyncMock(undefined),
  bulkGenerate: asyncMock([]),
}

describe('infrastructure component smoke coverage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { navigate: asyncMock(true) } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: vi.fn().mockReturnValue(null) },
              queryParamMap: { get: vi.fn().mockReturnValue(null) },
              data: {},
            },
          },
        },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(key: string) => string>((key) => key) },
        },
        { provide: MessageService, useValue: { add: vi.fn() } },
        { provide: ConfirmationService, useValue: { confirm: vi.fn() } },
        {
          provide: ChangeDetectorRef,
          useValue: { markForCheck: vi.fn(), detectChanges: vi.fn() },
        },
        { provide: ElementRef, useValue: new ElementRef(document.createElement('div')) },
        { provide: PracticeService, useValue: serviceMock },
        { provide: TemplateService, useValue: serviceMock },
        { provide: BookReferenceService, useValue: serviceMock },
        { provide: UserSettingsService, useValue: serviceMock },
        { provide: SweepDrillService, useValue: serviceMock },
        { provide: DegreesDrillService, useValue: serviceMock },
        { provide: ScaleService, useValue: serviceMock },
        { provide: ScaleTypeService, useValue: serviceMock },
        { provide: StrummingPatternService, useValue: serviceMock },
        { provide: ChordService, useValue: serviceMock },
        { provide: ChordFingeringService, useValue: serviceMock },
        { provide: FretboardDrillService, useValue: serviceMock },
        { provide: ChecklistTemplateService, useValue: serviceMock },
        { provide: BookService, useValue: serviceMock },
        { provide: CategoryService, useValue: serviceMock },
        { provide: CatalogService, useValue: serviceMock },
        { provide: CountdownTimerService, useValue: { start: vi.fn(), stop: vi.fn() } },
        {
          provide: NoteSequencePlayerService,
          useValue: { start: vi.fn(), pause: vi.fn(), resume: vi.fn(), stop: vi.fn() },
        },
      ],
    })
  })

  it.each<ComponentCtor>([
    PracticeExecutionPageComponent,
    BulkGenerateDialogComponent,
    BulkDiscardDialogComponent,
    SingleDateGenerateDialogComponent,
    SightReadingExecutionComponent,
    FretboardSweepExecutionComponent,
    ChordChangesExecutionComponent,
    ChordProgressionExecutionComponent,
    DegreeChangesExecutionComponent,
    FretboardNotesExecutionComponent,
    FreeExecutionComponent,
    StrummingExecutionComponent,
    ScalesExecutionComponent,
    RepertoireExecutionComponent,
    GuitarProExecutionComponent,
    ExerciseFormComponent,
    GuitarProExerciseFormComponent,
    ChecklistTemplateFormPageComponent,
    LibraryBookFormPageComponent,
    LibraryChordFormPageComponent,
    LibraryScaleFormPageComponent,
    LibraryScaleTypeFormPageComponent,
    LibrarySweepDrillFormPageComponent,
    LibraryFretboardDrillFormPageComponent,
    LibraryDegreesDrillFormPageComponent,
    SweepDrillFormComponent,
    FretboardDrillFormComponent,
    DegreesDrillFormComponent,
    ChordProgressionFormComponent,
    StrummingPatternFormComponent,
    SettingsPageComponent,
  ])('instantiates %p with its injected collaborators', (Ctor) => {
    const env = TestBed.inject(EnvironmentInjector)

    const instance = runInInjectionContext(env, () => new Ctor())

    expect(instance).toBeTruthy()
  })
})
