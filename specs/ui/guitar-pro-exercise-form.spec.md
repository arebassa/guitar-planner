# GuitarProExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-guitar-pro-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/guitar-pro-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/guitar_pro`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'guitar_pro'`)

## Purpose

Full-page form for creating and editing an Exercise of type `guitar_pro`: base fields, then a single type-specific `p-card` to upload a Guitar Pro file (`.gp`/`.gp3`/`.gp4`/`.gp5`/`.gpx`), pick which guitar track to use (when the file has more than one), and capture artist/composer + repertoire status (piece-level metadata, distinct from `repertoire-exercise-form`'s own fields, which don't exist yet — see that spec).

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)

fileName = signal<string | null>(null)
parsingFile = signal(false)
parseError = signal(false)
guitarTracks = signal<GuitarTrackOption[]>([])   // { index: number; name: string }[]
trackIndex = signal(0)
artist = signal('')
pieceStatusKey = signal('')
statusOptionsLoading = signal(true)
statusOptions = signal<SelectOption[]>([])        // { value: string; labelKey: string }[], loaded from CatalogService

private stagedFileSig = signal<File | null>(null)
private existingFilePathSig = signal('')
private existingOriginalFilenameSig = signal('')
hasFile = computed(() => !!stagedFileSig() || !!existingFilePathSig())

form = new FormGroup({ ...createBaseExerciseFormControls() })  // no guitar_pro-specific FormControls — everything else is plain signals
private readonly formValue = toSignal(form.valueChanges, { initialValue: form.getRawValue() })

canSave = computed(() => {
  formValue()
  return form.valid && hasFile() && !parsingFile() && !parseError()
})

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = formValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim()) items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (v.difficulty == null) items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length) items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (!hasFile()) items.push({ key: 'validation.guitar_pro.file_required', fieldId: 'gp-file' })
  return items
})

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
guitarProFileService = inject(GuitarProFileService)
catalogSvc = inject(CatalogService)
messageService = inject(MessageService)
t = inject(TranslateService)
```

```ts
// General MIDI program numbers 24–31 cover the guitar family (acoustic/electric,
// clean/muted/overdrive/distortion/harmonics); 32–39 is bass, kept out on purpose.
const GUITAR_PROGRAM_MIN = 24
const GUITAR_PROGRAM_MAX = 31

interface GuitarTrackOption {
  index: number
  name: string
}
interface SelectOption {
  value: string
  labelKey: string
}

async function findGuitarTracks(buffer: ArrayBuffer): Promise<GuitarTrackOption[]>
// Loads @coderline/alphatab dynamically, builds a disabled-player AlphaTabApi
// against a detached <div>, parses the buffer via api.load(), and resolves the
// tracks whose playbackInfo.program falls in [GUITAR_PROGRAM_MIN, GUITAR_PROGRAM_MAX].
// Rejects if AlphaTab's own api.error fires (unparseable file). Always api.destroy()s.
```

**No variations section** for this type. Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent` — do not inject `CategoryService` here.

## Template

### Page shell

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. `contentWidth="fluid"` (needed for `ExerciseFormBaseFieldsComponent`'s Quill toolbar — ADR-0055).

```
p-toast

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.guitar_pro.new_title"
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="exercise.load_error"
  contentWidth="fluid"
  [showSaveButton]: true
  [canSave]: canSave()
  [saveTooltip]: pendingValidations()[0]?.key | translate
  [validationItems]: pendingValidations()
  (back): navigateBack()
  (save): onSave()

  ng-template formPageShellContent
    app-exercise-form-base-fields #baseFields
      [form]: form
      [exerciseId]: exercise()?.id ?? null
      [exerciseToFill]: exercise()
      (touched): isTouched.set(true)

    p-card [header]="'exercise.guitar_pro.section_config' | translate"
      div.field
        label for="gp-file" → 'exercise.guitar_pro.file_label' | translate
        div.file-row
          input #fileInput id="gp-file" type="file" accept=".gp,.gp3,.gp4,.gp5,.gpx"
            (change): onFileSelected($event)
          @if (fileName())
            span.file-name {{ fileName() }}
        @if (parsingFile())
          p-message severity="info" [text]: 'exercise.guitar_pro.parsing' | translate
        @if (parseError())
          p-message severity="error" [text]: 'exercise.guitar_pro.parse_error' | translate
        @if (isTouched() && !hasFile())
          p-message severity="error" [text]: 'validation.guitar_pro.file_required' | translate

      @if (guitarTracks().length > 1)
        div.field
          label for="gp-track" → 'exercise.guitar_pro.track_label' | translate
          p-select id="gp-track"
            [options]: guitarTracks() [ngModel]: trackIndex() (ngModelChange): trackIndex.set($event)
            optionLabel="name" optionValue="index" styleClass="w-full"

      @if (hasFile() && guitarTracks().length === 0 && !parsingFile() && !parseError())
        p-message severity="warn" [text]: 'exercise.guitar_pro.no_guitar_tracks' | translate

      div.field
        label for="gp-artist" → 'exercise.artist_composer' | translate
        input id="gp-artist" pInputText [(ngModel)]: artist style="width:100%"

      div.field
        label for="gp-status" → 'exercise.repertoire_status' | translate
        @if (statusOptionsLoading())
          p-skeleton height="40px"
        @else
          p-select id="gp-status"
            [options]: statusOptions() [ngModel]: pieceStatusKey() (ngModelChange): pieceStatusKey.set($event)
            optionLabel="labelKey" optionValue="value" styleClass="w-full"
            ng-template #selectedItem let-opt {{ opt.labelKey | translate }}
            ng-template #item let-opt {{ opt.labelKey | translate }}
```

Note: `guitarTracks().length > 1` gates the track picker — with exactly one guitar track it's used implicitly (`trackIndex` stays `0`/whatever `parseFile()` auto-selected) and no picker is shown at all; with zero, the `no_guitar_tracks` warning shows instead.

## Interactions

- **ngOnInit()**: `loadStatusOptions()` (async, not awaited). If `exerciseInput`: `exercise.set(exerciseInput)`, `await fillFromExercise(exerciseInput)`. Else: reads `:id` from route, `await loadExercise(id)` if present.

- **onFileSelected(event)**: reads the first `File` from the input; if none, return. `isTouched.set(true)`, `stagedFileSig.set(file)`, clears `existingFilePathSig`/`existingOriginalFilenameSig`, sets `fileName.set(file.name)`, then `await parseFile(file)`.

- **parseFile(file)** (private): `parsingFile.set(true)`, `parseError.set(false)`, `guitarTracks.set([])`. `const buffer = await file.arrayBuffer()`, `const tracks = await findGuitarTracks(buffer)`, `guitarTracks.set(tracks)`, `trackIndex.set(tracks[0]?.index ?? 0)`. On error (unparseable file): `parseError.set(true)`. `parsingFile.set(false)` in `finally`.

- **navigateBack()**: `router.navigate(['/exercises'])`.

- **onSave()**: `isTouched.set(true)`; if `!canSave()` return. `const commonFields = { artistComposer: null, pieceStatusKey: pieceStatusKey() || null }` — note `artistComposer` is always sent `null` at the top level; the real artist text is persisted inside `payload.artist`, not as a top-level exercise field (see payload shape below — this looks like it may be a latent inconsistency in the current code, but this spec documents behavior as-is, not as it "should" be).

  - **Edit mode**: if a new file was staged (`stagedFileSig()`), first `guitarProFileService.upload(exerciseId, stagedFile)` (returns `{ filePath, originalFilename }`), then `exerciseService.update(exerciseId, { ...base, ...commonFields, type: 'guitar_pro', payload: { version: 1, filePath: uploaded.filePath, originalFilename: uploaded.originalFilename, trackIndex: trackIndex(), artist: artist() || null } })`. If no new file was staged, same `update` call but reusing `existingFilePathSig()`/`existingOriginalFilenameSig()` as `filePath`/`originalFilename`.
  - **Create mode**: creates the exercise first with an empty placeholder payload (`{ version: 1, filePath: '', originalFilename: '', trackIndex: 0, artist: null }`), then uploads the staged file against the new exercise's id, then a second `update()` call with the real payload (`filePath`/`originalFilename`/`trackIndex()`/`artist()`) — this two-step flow exists because the upload's storage path depends on the exercise's own id, which doesn't exist until after creation. Then uploads `baseFields.getStagedFiles()` and `baseFields.getBufferedBookRefs()`, same as every other exercise form's create path.
  - On success (either mode): `router.navigate(['/exercises'])`.
  - On error (any step): `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('exercise.save_error') })`.

- **fillFromExercise(ex)** (private, async): reads `ex.payload`; sets `artist`, `pieceStatusKey` (from `ex.pieceStatusKey`, a top-level Exercise field, not from the payload), `trackIndex`, `existingFilePathSig`/`existingOriginalFilenameSig`/`fileName`. If `payload.url` is present (the backend-computed public URL for the already-uploaded file), fetches it and re-parses it via `findGuitarTracks()` to repopulate `guitarTracks` for the track picker — `parsingFile`/`parseError` gate this the same way as a fresh upload.

- **loadStatusOptions()** (private): `statusOptionsLoading.set(true)` → `catalogSvc.getValues('repertoire_status')` → prepends a `{ value: '', labelKey: 'exercise.status_none' }` entry, sets `statusOptions`. `statusOptionsLoading.set(false)` in `finally`.

- **loadExercise(id)** (private): `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)`, `await fillFromExercise(ex)`. On error: `loadError.set(true)`. `loading.set(false)` in `finally`.

## Layout

The shell's content area (`contentWidth="fluid"`) provides the outer padding. Inside the type `p-card`: a vertical stack of `.field` blocks (`margin-bottom: 16px`, last child excluded).

## Responsive

No component-specific breakpoints beyond `.file-row` wrapping (`flex-wrap: wrap`) — the shell's own responsive behavior applies otherwise.

## Loading state

Mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado y sustituye el botón Guardar por un skeleton propio. Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'exercise.load_error'`. Ninguno de los dos lo implementa este componente — viven dentro del shell.

Mientras `statusOptionsLoading()` es true: `p-skeleton height="40px"` en lugar del `p-select` de estado. Mientras `parsingFile()` es true: `p-message severity="info"` con `'exercise.guitar_pro.parsing'` (no bloquea el resto del formulario, solo informa).

## Empty states

- **Sin fichero todavía**: solo se ve el `<input type="file">` vacío; si `isTouched()`, el mensaje de error `validation.guitar_pro.file_required`.
- **Fichero sin pistas de guitarra**: `p-message severity="warn"` con `'exercise.guitar_pro.no_guitar_tracks'` (solo cuando `hasFile() && guitarTracks().length === 0 && !parsingFile() && !parseError()`).
- **Fichero con exactamente 1 pista de guitarra**: no se muestra el selector de pista — se usa implícitamente.

## CSS classes (component-scoped)

No `.sticky-header`/`.page-content` CSS in this component — that layout lives entirely in `app-form-page-shell`. Remaining component-scoped classes:

```css
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}
.field:last-child {
  margin-bottom: 0;
}
.field label {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-color-secondary);
}
.file-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.file-name {
  font-size: var(--text-sm);
  color: var(--text-color);
}
```

## i18n keys

| Key                                    | Spanish                                             |
| -------------------------------------- | --------------------------------------------------- |
| `exercise.guitar_pro.new_title`        | Nuevo ejercicio — Guitar Pro                        |
| `exercise.guitar_pro.section_config`   | Configuración del fichero                           |
| `exercise.guitar_pro.file_label`       | Fichero Guitar Pro                                  |
| `exercise.guitar_pro.parsing`          | Analizando el fichero...                            |
| `exercise.guitar_pro.parse_error`      | No se ha podido leer el fichero                     |
| `exercise.guitar_pro.track_label`      | Pista de guitarra                                   |
| `exercise.guitar_pro.no_guitar_tracks` | El fichero no tiene pistas de guitarra reconocibles |
| `validation.guitar_pro.file_required`  | Selecciona un fichero Guitar Pro                    |
| `exercise.artist_composer`             | Artista / Compositor                                |
| `exercise.repertoire_status`           | Estado de trabajo                                   |
| `exercise.status_none`                 | Sin estado                                          |
| `exercise.load_error`                  | Error al cargar el ejercicio                        |
| `exercise.save_error`                  | Error al guardar el ejercicio                       |
| `action.save`                          | Guardar                                             |
| `action.back`                          | Volver                                              |

Repertoire status option labels (`statusOptions()[].labelKey`) come from `CatalogService.getValues('repertoire_status')` — a DB-backed catalog (ADR-0014), not enumerated here.

## Validation

Items for `<app-validation-summary>` (via the shell's `[validationItems]="pendingValidations()"`):

| Key                                       | fieldId            | Condición           |
| ----------------------------------------- | ------------------ | ------------------- |
| `validation.exercise.name_required`       | `field-name`       | `name` vacío        |
| `validation.exercise.difficulty_required` | `field-difficulty` | `difficulty` nulo   |
| `validation.exercise.categories_required` | `field-categories` | `categoryIds` vacío |
| `validation.guitar_pro.file_required`     | `gp-file`          | `!hasFile()`        |

El botón Guardar del shell también se deshabilita mientras `parsingFile()` es true o `parseError()` es true (vía `canSave()`), aunque estos dos casos no generan su propio `ValidationItem` — se comunican solo mediante los mensajes inline junto al campo de fichero.
