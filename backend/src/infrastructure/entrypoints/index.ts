import { ChordProgressionExerciseService } from '../../domain/services/chord-progression-exercise.service.js'
import {
  GetFretboardStats,
  ListAnswers,
  RecordAnswers,
} from '../../application/usecases/ExerciseAnswers.js'
import { DatabaseExerciseAnswerAdapter } from '../adapters/database-exercise-answer.adapter.js'
import { registerAnswerRoutes } from './routes/answer.routes.js'
import {
  CreateFretboardPreset,
  ListFretboardPresets,
  UpdateFretboardPreset,
} from '../../application/usecases/FretboardPresets.js'
import { DatabaseFretboardPresetAdapter } from '../adapters/database-fretboard-preset.adapter.js'
import { PreviewFretboard } from '../../application/usecases/PreviewFretboard.js'
import { registerFretboardRoutes } from './routes/fretboard.routes.js'
import { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'
import { GetEffectiveConfig } from '../../application/usecases/GetEffectiveConfig.js'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp, UPLOADS_ROOT } from './app.js'
import { registerCatalogRoutes } from './routes/catalog.routes.js'
import { registerCategoryRoutes } from './routes/category.routes.js'
import { registerExerciseRoutes } from './routes/exercise.routes.js'
import { registerVariationRoutes } from './routes/variation.routes.js'
import { registerTemplateRoutes } from './routes/template.routes.js'
import { registerPracticeRoutes } from './routes/practice.routes.js'
import { DatabaseCatalogAdapter } from '../adapters/catalog/database-catalog.adapter.js'
import { DatabaseCategoryAdapter } from '../adapters/category/database-category.adapter.js'
import { DatabaseExerciseAdapter } from '../adapters/exercise/database-exercise.adapter.js'
import { DatabaseVariationAdapter } from '../adapters/variation/database-variation.adapter.js'
import { DatabaseTemplateAdapter } from '../adapters/template/database-template.adapter.js'
import { DatabasePracticeAdapter } from '../adapters/practice/database-practice.adapter.js'
import { CreateCategory } from '../../application/usecases/CreateCategory.js'
import { UpdateCategory } from '../../application/usecases/UpdateCategory.js'
import { ArchiveCategory } from '../../application/usecases/ArchiveCategory.js'
import { DeleteCategory } from '../../application/usecases/DeleteCategory.js'
import { GetCategories } from '../../application/usecases/GetCategories.js'
import { CreateExercise } from '../../application/usecases/CreateExercise.js'
import { UpdateExercise } from '../../application/usecases/UpdateExercise.js'
import { ArchiveExercise } from '../../application/usecases/ArchiveExercise.js'
import { DeleteExercise } from '../../application/usecases/DeleteExercise.js'
import { GetExercises } from '../../application/usecases/GetExercises.js'
import { GetExercise } from '../../application/usecases/GetExercise.js'
import { DuplicateExercise } from '../../application/usecases/DuplicateExercise.js'
import { CreateVariation } from '../../application/usecases/CreateVariation.js'
import { UpdateVariation } from '../../application/usecases/UpdateVariation.js'
import { ArchiveVariation } from '../../application/usecases/ArchiveVariation.js'
import { DeleteVariation } from '../../application/usecases/DeleteVariation.js'
import { GetVariations } from '../../application/usecases/GetVariations.js'
import { GetVariation } from '../../application/usecases/GetVariation.js'
import { CreateTemplate } from '../../application/usecases/CreateTemplate.js'
import { UpdateTemplate } from '../../application/usecases/UpdateTemplate.js'
import { ArchiveTemplate } from '../../application/usecases/ArchiveTemplate.js'
import { DeleteTemplate } from '../../application/usecases/DeleteTemplate.js'
import { DuplicateTemplate } from '../../application/usecases/DuplicateTemplate.js'
import { GetTemplates } from '../../application/usecases/GetTemplates.js'
import { GetTemplate } from '../../application/usecases/GetTemplate.js'
import { GetBlockWarnings } from '../../application/usecases/GetBlockWarnings.js'
import { GeneratePractice } from '../../application/usecases/GeneratePractice.js'
import { StartQuickPractice } from '../../application/usecases/StartQuickPractice.js'
import { GetPractices } from '../../application/usecases/GetPractices.js'
import { GetPracticeHistory } from '../../application/usecases/GetPracticeHistory.js'
import { GetPracticeById } from '../../application/usecases/GetPracticeById.js'
import { DiscardPractice } from '../../application/usecases/DiscardPractice.js'
import { RegeneratePractice } from '../../application/usecases/RegeneratePractice.js'
import { StartPractice } from '../../application/usecases/StartPractice.js'
import { PausePractice } from '../../application/usecases/PausePractice.js'
import { ResumePractice } from '../../application/usecases/ResumePractice.js'
import { RecordExecution } from '../../application/usecases/RecordExecution.js'
import { SkipExercise } from '../../application/usecases/SkipExercise.js'
import { CompletePractice } from '../../application/usecases/CompletePractice.js'
import { EndRest } from '../../application/usecases/EndRest.js'
import { UpdatePracticeSchedule } from '../../application/usecases/UpdatePracticeSchedule.js'
import { GetPracticesByDate } from '../../application/usecases/GetPracticesByDate.js'
import { GetUnscheduledPractices } from '../../application/usecases/GetUnscheduledPractices.js'
import { GetPracticeLabels } from '../../application/usecases/GetPracticeLabels.js'
import { BulkGeneratePractices } from '../../application/usecases/BulkGeneratePractices.js'
import { CountPendingPractices } from '../../application/usecases/CountPendingPractices.js'
import { BulkDiscardPractices } from '../../application/usecases/BulkDiscardPractices.js'
import { CreateTip } from '../../application/usecases/CreateTip.js'
import { UpdateTip } from '../../application/usecases/UpdateTip.js'
import { DeleteTip } from '../../application/usecases/DeleteTip.js'
import { GetTips } from '../../application/usecases/GetTips.js'
import { GetNextTip } from '../../application/usecases/GetNextTip.js'
import { GetDashboard } from '../../application/usecases/GetDashboard.js'
import { registerTipRoutes } from './routes/tip.routes.js'
import { registerDashboardRoutes } from './routes/dashboard.routes.js'
import { DatabaseExecutionAdapter } from '../adapters/execution/database-execution.adapter.js'
import { DatabaseTipAdapter } from '../adapters/tips/database-tip.adapter.js'
import { DatabaseDashboardAdapter } from '../adapters/dashboard/database-dashboard.adapter.js'
import { WeightedRandomTipSelector } from '../adapters/tips/weighted-random-tip-selector.js'
import { WeightedScoringAdapter } from '../adapters/scoring/weighted-scoring.adapter.js'
import { DEFAULT_SCORING_CONFIG } from '../adapters/scoring/ScoringConfig.js'
import { ExerciseTypeRegistryAdapter } from '../adapters/exercise-type/exercise-type-registry.adapter.js'
import { FreeExerciseTypePlugin } from '../adapters/exercise-type/free-exercise-type.plugin.js'
import { RepertoireExerciseTypePlugin } from '../adapters/exercise-type/repertoire-exercise-type.plugin.js'
import { ChordChangesExerciseTypePlugin } from '../adapters/exercise-type/chord-changes-exercise-type.plugin.js'
import { StrummingExerciseTypePlugin } from '../adapters/exercise-type/strumming-exercise-type.plugin.js'
import { ChordProgressionExerciseTypePlugin } from '../adapters/exercise-type/chord-progression-exercise-type.plugin.js'
import { FretboardNotesExerciseTypePlugin } from '../adapters/exercise-type/fretboard-notes-exercise-type.plugin.js'
import { FretboardSweepExerciseTypePlugin } from '../adapters/exercise-type/fretboard-sweep-exercise-type.plugin.js'
import { DegreeChangesExerciseTypePlugin } from '../adapters/exercise-type/degree-changes-exercise-type.plugin.js'
import { SightReadingExerciseTypePlugin } from '../adapters/exercise-type/sight-reading-exercise-type.plugin.js'
import { ScalesExerciseTypePlugin } from '../adapters/exercise-type/scales-exercise-type.plugin.js'
import { GuitarProExerciseTypePlugin } from '../adapters/exercise-type/guitar-pro-exercise-type.plugin.js'
import { SpiderwalkExerciseTypePlugin } from '../adapters/exercise-type/spiderwalk-exercise-type.plugin.js'
import { LooperExerciseTypePlugin } from '../adapters/exercise-type/looper-exercise-type.plugin.js'
import { CagedExerciseTypePlugin } from '../adapters/exercise-type/caged-exercise-type.plugin.js'
import { TriadShapesExerciseTypePlugin } from '../adapters/exercise-type/triad-shapes-exercise-type.plugin.js'
import { TriadChangesExerciseTypePlugin } from '../adapters/exercise-type/triad-changes-exercise-type.plugin.js'
import { SuccessCriterionRegistryAdapter } from '../adapters/success-criterion/success-criterion-registry.adapter.js'
import { FreeCriterionPlugin } from '../adapters/success-criterion/free-criterion.plugin.js'
import { BpmTargetCriterionPlugin } from '../adapters/success-criterion/bpm-target-criterion.plugin.js'
import { RepetitionsCriterionPlugin } from '../adapters/success-criterion/repetitions-criterion.plugin.js'
import { ConsecutiveRepetitionsCriterionPlugin } from '../adapters/success-criterion/consecutive-repetitions-criterion.plugin.js'
import { ChecklistCriterionPlugin } from '../adapters/success-criterion/checklist-criterion.plugin.js'
import { DatabaseAttachmentAdapter } from '../adapters/attachment/database-attachment.adapter.js'
import { DiskFileStorageAdapter } from '../adapters/attachment/disk-file-storage.adapter.js'
import { UploadAttachment } from '../../application/usecases/UploadAttachment.js'
import { UploadGuitarProFile } from '../../application/usecases/UploadGuitarProFile.js'
import { UploadLooperMedia } from '../../application/usecases/UploadLooperMedia.js'
import { DeleteAttachment } from '../../application/usecases/DeleteAttachment.js'
import { GetAttachments } from '../../application/usecases/GetAttachments.js'
import { registerAttachmentRoutes } from './routes/attachment.routes.js'
import { registerChordRoutes } from './routes/chord.routes.js'
import { registerChordFingeringRoutes } from './routes/chord-fingering.routes.js'
import { registerStrummingPatternRoutes } from './routes/strumming-pattern.routes.js'
import { registerChordProgressionRoutes } from './routes/chord-progression.routes.js'
import { registerMetronomePresetRoutes } from './routes/metronome-preset.routes.js'
import { registerSettingsRoutes } from './routes/settings.routes.js'
import { DatabaseChordAdapter } from '../adapters/chord/database-chord.adapter.js'
import { DatabaseSettingsAdapter } from '../adapters/settings/database-settings.adapter.js'
import { GetSettings } from '../../application/usecases/GetSettings.js'
import { UpdateSettings } from '../../application/usecases/UpdateSettings.js'
import { DatabaseChordFingeringAdapter } from '../adapters/chord-fingering/database-chord-fingering.adapter.js'
import { DatabaseStrummingPatternAdapter } from '../adapters/strumming-pattern/database-strumming-pattern.adapter.js'
import { DatabaseChordProgressionAdapter } from '../adapters/chord-progression/database-chord-progression.adapter.js'
import { DatabaseMetronomePresetAdapter } from '../adapters/metronome-preset/database-metronome-preset.adapter.js'
import { CreateChord } from '../../application/usecases/CreateChord.js'
import { UpdateChord } from '../../application/usecases/UpdateChord.js'
import { DeleteChord } from '../../application/usecases/DeleteChord.js'
import { GetChords } from '../../application/usecases/GetChords.js'
import { GetChord } from '../../application/usecases/GetChord.js'
import { GetChordTags } from '../../application/usecases/GetChordTags.js'
import { CreateChordFingering } from '../../application/usecases/CreateChordFingering.js'
import { UpdateChordFingering } from '../../application/usecases/UpdateChordFingering.js'
import { DeleteChordFingering } from '../../application/usecases/DeleteChordFingering.js'
import { GetChordFingerings } from '../../application/usecases/GetChordFingerings.js'
import { CreateStrummingPattern } from '../../application/usecases/CreateStrummingPattern.js'
import { UpdateStrummingPattern } from '../../application/usecases/UpdateStrummingPattern.js'
import { DeleteStrummingPattern } from '../../application/usecases/DeleteStrummingPattern.js'
import { GetStrummingPatterns } from '../../application/usecases/GetStrummingPatterns.js'
import { GetStrummingPattern } from '../../application/usecases/GetStrummingPattern.js'
import { CreateMetronomePreset } from '../../application/usecases/CreateMetronomePreset.js'
import { UpdateMetronomePreset } from '../../application/usecases/UpdateMetronomePreset.js'
import { DeleteMetronomePreset } from '../../application/usecases/DeleteMetronomePreset.js'
import { GetMetronomePresets } from '../../application/usecases/GetMetronomePresets.js'
import { GetMetronomePreset } from '../../application/usecases/GetMetronomePreset.js'
import { CreateChordProgression } from '../../application/usecases/CreateChordProgression.js'
import { UpdateChordProgression } from '../../application/usecases/UpdateChordProgression.js'
import { DeleteChordProgression } from '../../application/usecases/DeleteChordProgression.js'
import { GetChordProgressions } from '../../application/usecases/GetChordProgressions.js'
import { GetChordProgression } from '../../application/usecases/GetChordProgression.js'
import { registerBookRoutes } from './routes/book.routes.js'
import { registerFretboardDrillRoutes } from './routes/fretboard-drill.routes.js'
import { DatabaseFretboardDrillAdapter } from '../adapters/fretboard-drill/database-fretboard-drill.adapter.js'
import { CreateFretboardDrill } from '../../application/usecases/CreateFretboardDrill.js'
import { UpdateFretboardDrill } from '../../application/usecases/UpdateFretboardDrill.js'
import { DeleteFretboardDrill } from '../../application/usecases/DeleteFretboardDrill.js'
import { GetFretboardDrills } from '../../application/usecases/GetFretboardDrills.js'
import { GetFretboardDrill } from '../../application/usecases/GetFretboardDrill.js'
import { registerSweepDrillRoutes } from './routes/sweep-drill.routes.js'
import { DatabaseSweepDrillAdapter } from '../adapters/sweep-drill/database-sweep-drill.adapter.js'
import { CreateSweepDrill } from '../../application/usecases/CreateSweepDrill.js'
import { UpdateSweepDrill } from '../../application/usecases/UpdateSweepDrill.js'
import { DeleteSweepDrill } from '../../application/usecases/DeleteSweepDrill.js'
import { ListSweepDrills } from '../../application/usecases/ListSweepDrills.js'
import { GetSweepDrill } from '../../application/usecases/GetSweepDrill.js'
import { registerDegreesDrillRoutes } from './routes/degrees-drill.routes.js'
import { DatabaseDegreesDrillAdapter } from '../adapters/degrees-drill/database-degrees-drill.adapter.js'
import { CreateDegreesDrill } from '../../application/usecases/CreateDegreesDrill.js'
import { UpdateDegreesDrill } from '../../application/usecases/UpdateDegreesDrill.js'
import { DeleteDegreesDrill } from '../../application/usecases/DeleteDegreesDrill.js'
import { ListDegreesDrills } from '../../application/usecases/ListDegreesDrills.js'
import { GetDegreesDrill } from '../../application/usecases/GetDegreesDrill.js'
import { registerSpiderwalkDrillRoutes } from './routes/spiderwalk-drill.routes.js'
import { DatabaseSpiderwalkDrillAdapter } from '../adapters/spiderwalk-drill/database-spiderwalk-drill.adapter.js'
import { CreateSpiderwalkDrill } from '../../application/usecases/CreateSpiderwalkDrill.js'
import { UpdateSpiderwalkDrill } from '../../application/usecases/UpdateSpiderwalkDrill.js'
import { DeleteSpiderwalkDrill } from '../../application/usecases/DeleteSpiderwalkDrill.js'
import { ListSpiderwalkDrills } from '../../application/usecases/ListSpiderwalkDrills.js'
import { GetSpiderwalkDrill } from '../../application/usecases/GetSpiderwalkDrill.js'
import { registerTriadShapeRoutes } from './routes/triad-shape.routes.js'
import { DatabaseTriadShapeAdapter } from '../adapters/triad-shape/database-triad-shape.adapter.js'
import { GetAllTriadShapes } from '../../application/usecases/GetAllTriadShapes.js'
import { GetTriadShape } from '../../application/usecases/GetTriadShape.js'
import { UpdateTriadShape } from '../../application/usecases/UpdateTriadShape.js'
import { RestoreTriadShape } from '../../application/usecases/RestoreTriadShape.js'
import { registerTriadShapeDrillRoutes } from './routes/triad-shape-drill.routes.js'
import { DatabaseTriadShapeDrillAdapter } from '../adapters/triad-shape-drill/database-triad-shape-drill.adapter.js'
import { CreateTriadShapeDrill } from '../../application/usecases/CreateTriadShapeDrill.js'
import { UpdateTriadShapeDrill } from '../../application/usecases/UpdateTriadShapeDrill.js'
import { DeleteTriadShapeDrill } from '../../application/usecases/DeleteTriadShapeDrill.js'
import { GetTriadShapeDrills } from '../../application/usecases/GetTriadShapeDrills.js'
import { GetTriadShapeDrill } from '../../application/usecases/GetTriadShapeDrill.js'
import { registerTriadDrillRoutes } from './routes/triad-drill.routes.js'
import { DatabaseTriadDrillAdapter } from '../adapters/triad-drill/database-triad-drill.adapter.js'
import { CreateTriadDrill } from '../../application/usecases/CreateTriadDrill.js'
import { UpdateTriadDrill } from '../../application/usecases/UpdateTriadDrill.js'
import { DeleteTriadDrill } from '../../application/usecases/DeleteTriadDrill.js'
import { ListTriadDrills } from '../../application/usecases/ListTriadDrills.js'
import { GetTriadDrill } from '../../application/usecases/GetTriadDrill.js'
import { registerBookReferenceRoutes } from './routes/book-reference.routes.js'
import { DatabaseBookAdapter } from '../adapters/book/database-book.adapter.js'
import { DatabaseBookReferenceAdapter } from '../adapters/book/database-book-reference.adapter.js'
import { CreateBook } from '../../application/usecases/CreateBook.js'
import { GetBooks } from '../../application/usecases/GetBooks.js'
import { GetBook } from '../../application/usecases/GetBook.js'
import { UpdateBook } from '../../application/usecases/UpdateBook.js'
import { DeleteBook } from '../../application/usecases/DeleteBook.js'
import { UploadBookCover } from '../../application/usecases/UploadBookCover.js'
import { CreateBookReference } from '../../application/usecases/CreateBookReference.js'
import { GetBookReferences } from '../../application/usecases/GetBookReferences.js'
import { GetBookExercises } from '../../application/usecases/GetBookExercises.js'
import { UpdateBookReference } from '../../application/usecases/UpdateBookReference.js'
import { DeleteBookReference } from '../../application/usecases/DeleteBookReference.js'
import { registerScaleRoutes } from './routes/scale.routes.js'
import { registerScaleTypeRoutes } from './routes/scale-type.routes.js'
import { DatabaseScaleAdapter } from '../adapters/scale/database-scale.adapter.js'
import { DatabaseScaleTypeAdapter } from '../adapters/scale-type/database-scale-type.adapter.js'
import { CreateScale } from '../../application/usecases/CreateScale.js'
import { UpdateScale } from '../../application/usecases/UpdateScale.js'
import { DeleteScale } from '../../application/usecases/DeleteScale.js'
import { GetScales } from '../../application/usecases/GetScales.js'
import { GetScale } from '../../application/usecases/GetScale.js'
import { CreateScaleType } from '../../application/usecases/CreateScaleType.js'
import { UpdateScaleType } from '../../application/usecases/UpdateScaleType.js'
import { DeleteScaleType } from '../../application/usecases/DeleteScaleType.js'
import { GetScaleTypes } from '../../application/usecases/GetScaleTypes.js'
import { GetScaleType } from '../../application/usecases/GetScaleType.js'
import {
  AddScaleFingering,
  UpdateScaleFingering,
  DeleteScaleFingering,
  ReorderScaleFingerings,
} from '../../application/usecases/ManageScaleFingering.js'
import { registerChecklistTemplateRoutes } from './routes/checklist-template.routes.js'
import { DatabaseChecklistTemplateAdapter } from '../adapters/checklist-template/database-checklist-template.adapter.js'
import { CreateChecklistTemplate } from '../../application/usecases/CreateChecklistTemplate.js'
import { UpdateChecklistTemplate } from '../../application/usecases/UpdateChecklistTemplate.js'
import { DeleteChecklistTemplate } from '../../application/usecases/DeleteChecklistTemplate.js'
import { GetChecklistTemplates } from '../../application/usecases/GetChecklistTemplates.js'
import { GetChecklistTemplate } from '../../application/usecases/GetChecklistTemplate.js'
import { GetChecklistTemplateTags } from '../../application/usecases/GetChecklistTemplateTags.js'
import { registerExerciseTypeRoutes } from './routes/exercise-type.routes.js'
import { GetExerciseTypes } from '../../application/usecases/GetExerciseTypes.js'
import { GetExerciseType } from '../../application/usecases/GetExerciseType.js'
import { DatabaseLibraryReferenceAdapter } from '../adapters/library-reference/database-library-reference.adapter.js'

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

const settingsRepo = new DatabaseSettingsAdapter(prisma)

const chordRepo = new DatabaseChordAdapter(prisma)
const chordFingeringRepo = new DatabaseChordFingeringAdapter(prisma)
const strummingPatternRepo = new DatabaseStrummingPatternAdapter(prisma)
const metronomePresetRepo = new DatabaseMetronomePresetAdapter(prisma)
const chordProgressionRepo = new DatabaseChordProgressionAdapter(prisma)
const fretboardDrillRepo = new DatabaseFretboardDrillAdapter(prisma)
const sweepDrillRepo = new DatabaseSweepDrillAdapter(prisma)
const degreesDrillRepo = new DatabaseDegreesDrillAdapter(prisma)
const spiderwalkDrillRepo = new DatabaseSpiderwalkDrillAdapter(prisma)
const triadShapeRepo = new DatabaseTriadShapeAdapter(prisma)
const triadShapeDrillRepo = new DatabaseTriadShapeDrillAdapter(prisma)
const triadDrillRepo = new DatabaseTriadDrillAdapter(prisma)
const scaleRepo = new DatabaseScaleAdapter(prisma)
const fretboardPresetRepo = new DatabaseFretboardPresetAdapter(prisma)
const exerciseConfigs = new ExerciseConfigService(fretboardDrillRepo, {
  presets: fretboardPresetRepo,
  sweep: sweepDrillRepo,
  triadShapes: triadShapeDrillRepo,
  degrees: degreesDrillRepo,
  triad: triadDrillRepo,
  spiderwalk: spiderwalkDrillRepo,
  scales: scaleRepo,
  chordFingerings: chordFingeringRepo,
})
const scaleTypeRepo = new DatabaseScaleTypeAdapter(prisma)

const fileStorage = new DiskFileStorageAdapter(UPLOADS_ROOT)
const attachmentRepo = new DatabaseAttachmentAdapter(prisma)

const exerciseTypeRegistry = new ExerciseTypeRegistryAdapter()
exerciseTypeRegistry.register(new FreeExerciseTypePlugin())
exerciseTypeRegistry.register(new RepertoireExerciseTypePlugin())
exerciseTypeRegistry.register(new ChordChangesExerciseTypePlugin())
exerciseTypeRegistry.register(new StrummingExerciseTypePlugin())
exerciseTypeRegistry.register(new ChordProgressionExerciseTypePlugin())
exerciseTypeRegistry.register(new FretboardNotesExerciseTypePlugin())
exerciseTypeRegistry.register(new FretboardSweepExerciseTypePlugin())
exerciseTypeRegistry.register(new DegreeChangesExerciseTypePlugin())
exerciseTypeRegistry.register(new SightReadingExerciseTypePlugin())
exerciseTypeRegistry.register(new ScalesExerciseTypePlugin())
exerciseTypeRegistry.register(new GuitarProExerciseTypePlugin())
exerciseTypeRegistry.register(new SpiderwalkExerciseTypePlugin())
exerciseTypeRegistry.register(new LooperExerciseTypePlugin())
exerciseTypeRegistry.register(new CagedExerciseTypePlugin())
exerciseTypeRegistry.register(new TriadShapesExerciseTypePlugin())
exerciseTypeRegistry.register(new TriadChangesExerciseTypePlugin())

const criterionRegistry = new SuccessCriterionRegistryAdapter()
criterionRegistry.register(new FreeCriterionPlugin())
criterionRegistry.register(new BpmTargetCriterionPlugin())
criterionRegistry.register(new RepetitionsCriterionPlugin())
criterionRegistry.register(new ConsecutiveRepetitionsCriterionPlugin())
criterionRegistry.register(new ChecklistCriterionPlugin())

const catalog = new DatabaseCatalogAdapter(prisma)
const libraryReferences = new DatabaseLibraryReferenceAdapter(prisma)
const categoryRepo = new DatabaseCategoryAdapter(prisma)
const exerciseRepo = new DatabaseExerciseAdapter(prisma)
const variationRepo = new DatabaseVariationAdapter(prisma)
const templateRepo = new DatabaseTemplateAdapter(prisma)
const practiceRepo = new DatabasePracticeAdapter(prisma)
const executionRepo = new DatabaseExecutionAdapter(prisma)
const answerRepo = new DatabaseExerciseAnswerAdapter(prisma)
const progressionExercises = new ChordProgressionExerciseService(
  chordRepo,
  chordFingeringRepo,
  strummingPatternRepo,
  variationRepo,
)
const scoring = new WeightedScoringAdapter(DEFAULT_SCORING_CONFIG)
const generatePractice = new GeneratePractice(
  templateRepo,
  practiceRepo,
  scoring,
  DEFAULT_SCORING_CONFIG.varietyGateRecentCount,
  fretboardDrillRepo,
  fileStorage,
  strummingPatternRepo,
  exerciseConfigs,
  progressionExercises,
)
const startQuickPractice = new StartQuickPractice(
  practiceRepo,
  fretboardDrillRepo,
  fileStorage,
  strummingPatternRepo,
  exerciseConfigs,
  progressionExercises,
)

const app = await createApp()

registerExerciseTypeRoutes(app, {
  getAll: new GetExerciseTypes(exerciseTypeRegistry),
  getOne: new GetExerciseType(exerciseTypeRegistry, criterionRegistry),
})
registerCatalogRoutes(app, catalog)
registerCategoryRoutes(app, {
  create: new CreateCategory(categoryRepo),
  update: new UpdateCategory(categoryRepo),
  archive: new ArchiveCategory(categoryRepo),
  delete: new DeleteCategory(categoryRepo),
  getAll: new GetCategories(categoryRepo),
})
registerExerciseRoutes(app, {
  create: new CreateExercise(
    exerciseRepo,
    catalog,
    exerciseTypeRegistry,
    criterionRegistry,
    libraryReferences,
    exerciseConfigs,
  ),
  update: new UpdateExercise(
    exerciseRepo,
    catalog,
    criterionRegistry,
    exerciseTypeRegistry,
    libraryReferences,
    exerciseConfigs,
    progressionExercises,
  ),
  archive: new ArchiveExercise(exerciseRepo),
  delete: new DeleteExercise(exerciseRepo),
  getAll: new GetExercises(exerciseRepo),
  getOne: new GetExercise(exerciseRepo),
  getEffectiveConfig: new GetEffectiveConfig(
    exerciseRepo,
    variationRepo,
    exerciseConfigs,
    progressionExercises,
  ),
  duplicate: new DuplicateExercise(exerciseRepo),
  uploadGuitarProFile: new UploadGuitarProFile(exerciseRepo, fileStorage),
  uploadLooperMedia: new UploadLooperMedia(exerciseRepo, fileStorage),
  storage: fileStorage,
})
registerVariationRoutes(app, {
  create: new CreateVariation(
    variationRepo,
    exerciseRepo,
    strummingPatternRepo,
    exerciseConfigs,
    progressionExercises,
  ),
  update: new UpdateVariation(
    variationRepo,
    exerciseRepo,
    strummingPatternRepo,
    exerciseConfigs,
    progressionExercises,
  ),
  archive: new ArchiveVariation(variationRepo),
  delete: new DeleteVariation(variationRepo),
  getAll: new GetVariations(variationRepo, exerciseRepo),
  getOne: new GetVariation(variationRepo, exerciseRepo),
})
registerTemplateRoutes(app, {
  create: new CreateTemplate(templateRepo, variationRepo),
  update: new UpdateTemplate(templateRepo, variationRepo),
  archive: new ArchiveTemplate(templateRepo),
  delete: new DeleteTemplate(templateRepo),
  duplicate: new DuplicateTemplate(templateRepo),
  getAll: new GetTemplates(templateRepo),
  getOne: new GetTemplate(templateRepo),
  getBlockWarnings: new GetBlockWarnings(templateRepo, variationRepo),
})
const tipRepo = new DatabaseTipAdapter(prisma)
const tipSelector = new WeightedRandomTipSelector()
const dashboardRepo = new DatabaseDashboardAdapter(prisma)
registerDashboardRoutes(app, new GetDashboard(dashboardRepo, tipRepo, tipSelector))
registerTipRoutes(app, {
  create: new CreateTip(tipRepo),
  update: new UpdateTip(tipRepo),
  delete: new DeleteTip(tipRepo),
  getAll: new GetTips(tipRepo),
  getNext: new GetNextTip(tipRepo, tipSelector),
})

registerPracticeRoutes(app, {
  generate: generatePractice,
  startQuick: startQuickPractice,
  getPending: new GetPractices(practiceRepo),
  getPracticesByDate: new GetPracticesByDate(practiceRepo),
  getUnscheduled: new GetUnscheduledPractices(practiceRepo),
  getLabels: new GetPracticeLabels(practiceRepo),
  getHistory: new GetPracticeHistory(practiceRepo),
  getById: new GetPracticeById(practiceRepo),
  discard: new DiscardPractice(practiceRepo),
  regenerate: new RegeneratePractice(practiceRepo, generatePractice),
  start: new StartPractice(executionRepo),
  pause: new PausePractice(executionRepo),
  resume: new ResumePractice(executionRepo),
  recordExecution: new RecordExecution(executionRepo),
  skip: new SkipExercise(executionRepo),
  complete: new CompletePractice(executionRepo),
  endRest: new EndRest(executionRepo),
  updateSchedule: new UpdatePracticeSchedule(practiceRepo),
  bulkGenerate: new BulkGeneratePractices(generatePractice, practiceRepo),
  countPending: new CountPendingPractices(practiceRepo),
  bulkDiscard: new BulkDiscardPractices(practiceRepo),
})

registerAttachmentRoutes(app, {
  upload: new UploadAttachment(attachmentRepo, exerciseRepo, fileStorage),
  delete: new DeleteAttachment(attachmentRepo, fileStorage),
  getAll: new GetAttachments(attachmentRepo, fileStorage),
})

registerChordRoutes(app, {
  create: new CreateChord(chordRepo),
  update: new UpdateChord(chordRepo),
  delete: new DeleteChord(chordRepo, exerciseRepo),
  getAll: new GetChords(chordRepo),
  getOne: new GetChord(chordRepo),
  getTags: new GetChordTags(chordRepo),
})

registerChordFingeringRoutes(app, {
  getAll: new GetChordFingerings(chordFingeringRepo),
  create: new CreateChordFingering(chordFingeringRepo, chordRepo),
  update: new UpdateChordFingering(chordFingeringRepo),
  delete: new DeleteChordFingering(chordFingeringRepo, exerciseRepo),
})

registerStrummingPatternRoutes(app, {
  create: new CreateStrummingPattern(strummingPatternRepo),
  update: new UpdateStrummingPattern(strummingPatternRepo, exerciseRepo, variationRepo),
  delete: new DeleteStrummingPattern(strummingPatternRepo, exerciseRepo, variationRepo),
  getAll: new GetStrummingPatterns(strummingPatternRepo),
  getOne: new GetStrummingPattern(strummingPatternRepo),
})

registerMetronomePresetRoutes(app, {
  create: new CreateMetronomePreset(metronomePresetRepo),
  update: new UpdateMetronomePreset(metronomePresetRepo),
  delete: new DeleteMetronomePreset(metronomePresetRepo, exerciseRepo),
  getAll: new GetMetronomePresets(metronomePresetRepo),
  getOne: new GetMetronomePreset(metronomePresetRepo),
})

registerSettingsRoutes(app, {
  get: new GetSettings(settingsRepo),
  update: new UpdateSettings(settingsRepo),
})

registerChordProgressionRoutes(app, {
  create: new CreateChordProgression(chordProgressionRepo),
  update: new UpdateChordProgression(chordProgressionRepo),
  delete: new DeleteChordProgression(chordProgressionRepo),
  getAll: new GetChordProgressions(chordProgressionRepo, chordRepo),
  getOne: new GetChordProgression(chordProgressionRepo, chordRepo),
})

const bookRepo = new DatabaseBookAdapter(prisma)
registerBookRoutes(app, {
  create: new CreateBook(bookRepo),
  getAll: new GetBooks(bookRepo),
  getOne: new GetBook(bookRepo),
  update: new UpdateBook(bookRepo),
  delete: new DeleteBook(bookRepo),
  uploadCover: new UploadBookCover(bookRepo, fileStorage),
  storage: fileStorage,
})

registerAnswerRoutes(
  app,
  new RecordAnswers(executionRepo, answerRepo),
  new ListAnswers(answerRepo),
  new GetFretboardStats(answerRepo),
)
registerFretboardRoutes(app, {
  preview: new PreviewFretboard(fretboardDrillRepo, {
    presets: fretboardPresetRepo,
    scales: scaleRepo,
    chordFingerings: chordFingeringRepo,
  }),
  listPresets: new ListFretboardPresets(fretboardPresetRepo),
  createPreset: new CreateFretboardPreset(fretboardPresetRepo),
  updatePreset: new UpdateFretboardPreset(fretboardPresetRepo),
})
registerFretboardDrillRoutes(app, {
  create: new CreateFretboardDrill(fretboardDrillRepo),
  update: new UpdateFretboardDrill(fretboardDrillRepo),
  delete: new DeleteFretboardDrill(fretboardDrillRepo),
  getAll: new GetFretboardDrills(fretboardDrillRepo),
  getOne: new GetFretboardDrill(fretboardDrillRepo),
})

registerSweepDrillRoutes(app, {
  create: new CreateSweepDrill(sweepDrillRepo),
  update: new UpdateSweepDrill(sweepDrillRepo),
  delete: new DeleteSweepDrill(sweepDrillRepo),
  getAll: new ListSweepDrills(sweepDrillRepo),
  getOne: new GetSweepDrill(sweepDrillRepo),
})

registerDegreesDrillRoutes(app, {
  create: new CreateDegreesDrill(degreesDrillRepo),
  update: new UpdateDegreesDrill(degreesDrillRepo),
  delete: new DeleteDegreesDrill(degreesDrillRepo),
  getAll: new ListDegreesDrills(degreesDrillRepo),
  getOne: new GetDegreesDrill(degreesDrillRepo),
})

registerSpiderwalkDrillRoutes(app, {
  create: new CreateSpiderwalkDrill(spiderwalkDrillRepo),
  update: new UpdateSpiderwalkDrill(spiderwalkDrillRepo),
  delete: new DeleteSpiderwalkDrill(spiderwalkDrillRepo),
  getAll: new ListSpiderwalkDrills(spiderwalkDrillRepo),
  getOne: new GetSpiderwalkDrill(spiderwalkDrillRepo),
})

registerTriadShapeRoutes(app, {
  getAll: new GetAllTriadShapes(triadShapeRepo),
  getOne: new GetTriadShape(triadShapeRepo),
  update: new UpdateTriadShape(triadShapeRepo),
  restore: new RestoreTriadShape(triadShapeRepo),
})

registerTriadShapeDrillRoutes(app, {
  create: new CreateTriadShapeDrill(triadShapeDrillRepo),
  update: new UpdateTriadShapeDrill(triadShapeDrillRepo),
  delete: new DeleteTriadShapeDrill(triadShapeDrillRepo),
  getAll: new GetTriadShapeDrills(triadShapeDrillRepo),
  getOne: new GetTriadShapeDrill(triadShapeDrillRepo),
})

registerTriadDrillRoutes(app, {
  create: new CreateTriadDrill(triadDrillRepo),
  update: new UpdateTriadDrill(triadDrillRepo),
  delete: new DeleteTriadDrill(triadDrillRepo),
  getAll: new ListTriadDrills(triadDrillRepo),
  getOne: new GetTriadDrill(triadDrillRepo),
})

registerScaleTypeRoutes(app, {
  create: new CreateScaleType(scaleTypeRepo),
  update: new UpdateScaleType(scaleTypeRepo),
  delete: new DeleteScaleType(scaleTypeRepo),
  getAll: new GetScaleTypes(scaleTypeRepo),
  getOne: new GetScaleType(scaleTypeRepo),
})

registerScaleRoutes(app, {
  create: new CreateScale(scaleRepo, scaleTypeRepo),
  update: new UpdateScale(scaleRepo, scaleTypeRepo),
  delete: new DeleteScale(scaleRepo),
  getAll: new GetScales(scaleRepo),
  getOne: new GetScale(scaleRepo),
  addFingering: new AddScaleFingering(scaleRepo),
  updateFingering: new UpdateScaleFingering(scaleRepo),
  deleteFingering: new DeleteScaleFingering(scaleRepo),
  reorderFingerings: new ReorderScaleFingerings(scaleRepo),
})

const checklistTemplateRepo = new DatabaseChecklistTemplateAdapter(prisma)
registerChecklistTemplateRoutes(app, {
  create: new CreateChecklistTemplate(checklistTemplateRepo),
  update: new UpdateChecklistTemplate(checklistTemplateRepo),
  delete: new DeleteChecklistTemplate(checklistTemplateRepo),
  getAll: new GetChecklistTemplates(checklistTemplateRepo),
  getOne: new GetChecklistTemplate(checklistTemplateRepo),
  getTags: new GetChecklistTemplateTags(checklistTemplateRepo),
})

const bookReferenceRepo = new DatabaseBookReferenceAdapter(prisma)
registerBookReferenceRoutes(app, {
  create: new CreateBookReference(bookReferenceRepo, bookRepo),
  getByExercise: new GetBookReferences(bookReferenceRepo),
  getByBook: new GetBookExercises(bookReferenceRepo),
  update: new UpdateBookReference(bookReferenceRepo),
  delete: new DeleteBookReference(bookReferenceRepo),
})

await app.listen({ port: 3000, host: '0.0.0.0' })
console.log('Server listening on http://0.0.0.0:3000')
