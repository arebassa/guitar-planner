import { readFile } from 'node:fs/promises'

// Real API calls against the E2E backend (ADR-0048) — each test
// creates its own data here and tears it down again in afterEach/afterAll,
// never depending on specific pre-existing rows.
import type { Page } from '@playwright/test'

const API_URL = process.env['API_URL'] ?? 'http://e2e-backend:3000'

async function api<T>(path: string, init?: RequestInit & { body?: unknown }): Promise<T> {
  const { body, headers, ...rest } = init ?? {}
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: body !== undefined ? { 'Content-Type': 'application/json', ...headers } : headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`${init?.method ?? 'GET'} ${path} -> ${res.status}: ${text}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export interface TestCategory {
  id: string
  name: string
  type: string
}

export async function createCategory(
  name: string,
  parentId: string | null = null,
): Promise<TestCategory> {
  return api<TestCategory>('/categories', {
    method: 'POST',
    body: { name, type: 'exercise', parentId },
  })
}

export async function archiveCategory(id: string): Promise<void> {
  await api(`/categories/${id}/archive`, { method: 'POST' })
}

export interface TestExercise {
  id: string
  name: string
  payload: Record<string, unknown>
}

export async function createExercise(input: {
  name: string
  type: string
  categoryIds: string[]
  difficulty?: number
  payload?: Record<string, unknown>
  successCriteria?: Record<string, unknown>
  favorite?: boolean
  bpm?: number
  metronomePresetId?: string | null
  instructions?: string
  instructionsGateRecommended?: boolean
}): Promise<TestExercise> {
  return api<TestExercise>('/exercises', {
    method: 'POST',
    body: {
      name: input.name,
      type: input.type,
      categoryIds: input.categoryIds,
      difficulty: input.difficulty ?? 1,
      payload: input.payload,
      successCriteria: input.successCriteria,
      favorite: input.favorite,
      bpm: input.bpm,
      metronomePresetId: input.metronomePresetId,
      instructions: input.instructions,
      instructionsGateRecommended: input.instructionsGateRecommended,
    },
  })
}

export async function archiveExercise(id: string): Promise<void> {
  await api(`/exercises/${id}/archive`, { method: 'POST' })
}

/** A library item stays while an archived, practised exercise refers to it. */
async function deleteUnlessReferenced(path: string): Promise<void> {
  try {
    await api(path, { method: 'DELETE' })
  } catch (err) {
    if (!String(err).includes('-> 409')) throw err
  }
}

/** Something that has been practised is kept for the history: it is archived instead. */
async function deleteOrArchive(path: string): Promise<void> {
  try {
    await api(path, { method: 'DELETE' })
  } catch (err) {
    if (!String(err).includes('-> 409')) throw err
    await api(`${path}/archive`, { method: 'POST' })
  }
}

export async function deleteExercise(id: string): Promise<void> {
  await deleteOrArchive(`/exercises/${id}`)
}

interface UploadGuitarProFileResult {
  filePath: string
  originalFilename: string
  url: string
}

/** Mirrors the frontend's own two-step flow (guitar-pro-exercise-form.component.ts):
 *  upload the binary via the dedicated multipart endpoint, then PATCH the
 *  exercise so filePath/originalFilename/trackIndex land in its payload — the
 *  upload endpoint itself only saves the file to disk, it never touches the
 *  exercise row. */
export async function attachGuitarProFile(
  exerciseId: string,
  fixturePath: string,
  filename: string,
): Promise<void> {
  const buffer = await readFile(fixturePath)
  const form = new FormData()
  form.append('file', new Blob([buffer]), filename)
  const res = await fetch(`${API_URL}/exercises/${exerciseId}/guitar-pro-file`, {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    throw new Error(`upload guitar-pro-file -> ${res.status}: ${await res.text()}`)
  }
  const uploaded = (await res.json()) as UploadGuitarProFileResult
  await api(`/exercises/${exerciseId}`, {
    method: 'PATCH',
    body: {
      payload: {
        version: 1,
        filePath: uploaded.filePath,
        originalFilename: uploaded.originalFilename,
        trackIndex: 0,
        artist: null,
      },
    },
  })
}

interface UploadLooperMediaResult {
  filePath: string
  originalFilename: string
  url: string
}

/** Mirrors the frontend's own two-step flow (looper-exercise-form.component.ts):
 *  upload the binary via the dedicated multipart endpoint, then PATCH the
 *  exercise so mediaSource.filePath/segments land in its payload — the
 *  upload endpoint itself only saves the file to disk, it never touches the
 *  exercise row. */
export async function attachLooperMedia(
  exerciseId: string,
  mediaKind: 'audio' | 'video',
  fixturePath: string,
  filename: string,
  segments: Record<string, unknown>[],
): Promise<void> {
  const buffer = await readFile(fixturePath)
  const form = new FormData()
  form.append('file', new Blob([buffer]), filename)
  const res = await fetch(
    `${API_URL}/exercises/${exerciseId}/looper-media?mediaKind=${mediaKind}`,
    { method: 'POST', body: form },
  )
  if (!res.ok) {
    throw new Error(`upload looper-media -> ${res.status}: ${await res.text()}`)
  }
  const uploaded = (await res.json()) as UploadLooperMediaResult
  await api(`/exercises/${exerciseId}`, {
    method: 'PATCH',
    body: {
      payload: {
        version: 1,
        mediaSource: { origin: 'uploaded', mediaKind, filePath: uploaded.filePath },
        segments,
      },
    },
  })
}

export interface TestTemplate {
  id: string
  name: string
}

/** Creates a template with a single pinned block referencing `exerciseId` —
 *  bypasses the Selection Algorithm entirely (ADR-0035), so the generated
 *  practice deterministically contains exactly this exercise. `preStartCountdownSeconds`
 *  defaults to 0 (disabled) — pass a value to exercise the Pre-Start Countdown
 *  overlay (issue #386, ADR-0049). */
export async function createPinnedTemplate(
  name: string,
  exerciseId: string,
  preStartCountdownSeconds = 0,
  variationId: string | null = null,
): Promise<TestTemplate> {
  return api<TestTemplate>('/templates', {
    method: 'POST',
    body: {
      name,
      restBetweenExercises: false,
      preStartCountdownSeconds,
      blocks: [
        {
          mode: 'pinned',
          exerciseId,
          variationId,
          durationMode: 'fixed',
          durationSeconds: 300,
          minExercises: 1,
          maxExercises: 1,
          order: 1,
        },
      ],
    },
  })
}

export async function createCategoryTemplate(
  name: string,
  categoryId: string,
): Promise<TestTemplate> {
  return api<TestTemplate>('/templates', {
    method: 'POST',
    body: {
      name,
      blocks: [
        {
          mode: 'category',
          categoryId,
          durationMode: 'fixed',
          durationSeconds: 300,
          minExercises: 1,
          maxExercises: 1,
          order: 1,
        },
      ],
    },
  })
}

export async function blockExercise(id: string, until: string): Promise<void> {
  await api(`/exercises/${id}`, { method: 'PATCH', body: { temporaryBlockUntil: until } })
}

export async function archiveTemplate(id: string): Promise<void> {
  await api(`/templates/${id}/archive`, { method: 'POST' })
}

export async function deleteTemplate(id: string): Promise<void> {
  await deleteOrArchive(`/templates/${id}`)
}

export interface TestPractice {
  id: string
}

/** Sets a Practice's `scheduledDate`/`label` (e.g. so it shows up in
 *  "today's" list) — mirrors calendar-page.component.ts's own scheduling
 *  call, `PATCH /practices/:id`. */
export async function updatePracticeSchedule(
  id: string,
  scheduledDate: string | null,
  label: string | null = null,
): Promise<TestPractice> {
  return api<TestPractice>(`/practices/${id}`, {
    method: 'PATCH',
    body: { scheduledDate, label },
  })
}

export async function generatePractice(templateId: string): Promise<TestPractice> {
  const practices = await api<TestPractice[]>(`/templates/${templateId}/practices?count=1`, {
    method: 'POST',
  })
  return practices[0]
}

const completePractice = (id: string) =>
  api(`/practices/${id}/complete`, { method: 'POST', body: {} })

/** Starts the Practice if it is not running yet. Only one may be active, and this
 *  stack is the suite's own and serial (ADR-0048), so a leftover one is closed. */
export async function startPractice(id: string): Promise<void> {
  const { state } = await api<{ state: string }>(`/practices/${id}`)
  if (state !== 'pending') return
  try {
    await api(`/practices/${id}/start`, { method: 'POST', body: {} })
  } catch (err) {
    const active = String(err).match(/already active: ([\w-]+)/)?.[1]
    if (!active) throw err
    await completePractice(active)
    await api(`/practices/${id}/start`, { method: 'POST', body: {} })
  }
}

/** The execution screen as the app reaches it: with the session already started. */
export async function openExecution(page: Page, practiceId: string): Promise<void> {
  await startPractice(practiceId)
  await page.goto(`/practices/${practiceId}/execute`)
}

/** Teardown: a pending Practice is discarded; a started one can only be closed. */
export async function deletePractice(id: string): Promise<void> {
  try {
    await api(`/practices/${id}`, { method: 'DELETE' })
  } catch (err) {
    if (!String(err).includes('already started')) throw err
    const { state } = await api<{ state: string }>(`/practices/${id}`)
    if (state === 'in_progress' || state === 'paused') await completePractice(id)
  }
}

export interface GuitarProDisplayPreferences {
  size: string
  zoom: number
  showChordDiagrams: boolean
  heatmapColorScheme: string
  heatmapLabelMode: string
  heatmapRootSource: string
  heatmapManualRoot: string
}

export interface TestSettings {
  guitarProDisplay: GuitarProDisplayPreferences | null
  defaultMetronomePresetId: string | null
  metronomeVolume: number
  metronomeMuted: boolean
  instructionsGatePreference: 'respect_exercise' | 'always' | 'never'
}

export async function getSettings(): Promise<TestSettings> {
  return api<TestSettings>('/settings')
}

export async function updateGuitarProDisplay(
  partial: Partial<GuitarProDisplayPreferences> | null,
): Promise<TestSettings> {
  return api<TestSettings>('/settings', {
    method: 'PATCH',
    body: { guitarProDisplay: partial },
  })
}

export async function updateMetronomeSettings(data: {
  defaultMetronomePresetId: string | null
  metronomeVolume: number
  metronomeMuted: boolean
}): Promise<TestSettings> {
  return api<TestSettings>('/settings', { method: 'PATCH', body: data })
}

export async function updateInstructionsGatePreference(
  instructionsGatePreference: 'respect_exercise' | 'always' | 'never',
): Promise<TestSettings> {
  return api<TestSettings>('/settings', {
    method: 'PATCH',
    body: { instructionsGatePreference },
  })
}

export interface PracticeFixture {
  categoryId: string
  exerciseId: string
  templateId: string
  practiceId: string
}

/** Composite setup used by the guitar_pro backfill specs: a category, a
 *  guitar_pro exercise with the real fixture file uploaded, a pinned
 *  template, and a generated practice ready to execute. */
export async function createGuitarProPractice(
  namePrefix: string,
  fixturePath: string,
  filename: string,
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'guitar_pro',
    categoryIds: [category.id],
    payload: { version: 1 },
  })
  await attachGuitarProFile(exercise.id, fixturePath, filename)
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

/** Composite setup for a `looper`-type exercise with a real, playable audio
 *  fixture (issue #397, ADR-0051) — a category, an 'uploaded'/'audio'
 *  looper exercise with `segments` and the fixture file uploaded, a pinned
 *  template, and a generated practice ready to execute. Needs an actual
 *  decodable audio file (not arbitrary bytes, unlike form-only tests) so the
 *  browser really plays it and fires real `timeupdate` events driving the
 *  Loop Segment engine — see `e2e/fixtures/silence.wav`. */
export async function createLooperPractice(
  namePrefix: string,
  fixturePath: string,
  filename: string,
  segments: Record<string, unknown>[],
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'looper',
    categoryIds: [category.id],
    payload: {
      version: 1,
      mediaSource: { origin: 'uploaded', mediaKind: 'audio', filePath: '' },
      segments,
    },
  })
  await attachLooperMedia(exercise.id, 'audio', fixturePath, filename, segments)
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

/** Composite setup for a short, non-scrolling exercise (a `free`-type
 *  exercise, no rendered tab content) — used to verify the sticky footer
 *  never regresses on short content while it's being fixed for long content. */
export async function createFreePractice(namePrefix: string): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'free',
    categoryIds: [category.id],
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

/** Same as `createFreePractice`, but the Exercise carries real `instructions`
 *  HTML and `instructionsGateRecommended: true` — used to exercise the
 *  Instructions Gate overlay (issue #500, ADR-0068) on a Template-generated
 *  Practice. */
export async function createFreePracticeWithInstructionsGate(
  namePrefix: string,
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'free',
    categoryIds: [category.id],
    instructions: '<p>Configura el capo en el traste 3 antes de empezar.</p>',
    instructionsGateRecommended: true,
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

/** Same as `createFreePractice`, but the template configures a Pre-Start
 *  Countdown (issue #386, ADR-0049) — for exercising the full-screen
 *  countdown overlay shown after pressing "Empezar". */
export async function createFreePracticeWithPreStartCountdown(
  namePrefix: string,
  preStartCountdownSeconds: number,
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'free',
    categoryIds: [category.id],
  })
  const template = await createPinnedTemplate(
    `${namePrefix} template`,
    exercise.id,
    preStartCountdownSeconds,
  )
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

interface TestScaleFingering {
  id: string
}
interface TestScale {
  id: string
  fingerings: TestScaleFingering[]
}

/** Picks the first library Scale that has at least one Fingering — dynamic,
 *  not a hardcoded id, since library data can differ across dev instances.
 *  Read-only reference data (like the pre-seeded chord library reused by
 *  chord-changes-exercise-form.spec.ts) — never created/torn down here. */
export async function getFirstScaleWithFingering(): Promise<{
  scaleId: string
  scaleFingerId: string
}> {
  const scales = await api<TestScale[]>('/library/scales')
  const scale = scales.find((s) => s.fingerings.length > 0)
  if (!scale) throw new Error('No library Scale with a Fingering found in this dev instance')
  return { scaleId: scale.id, scaleFingerId: scale.fingerings[0].id }
}

interface TestChord {
  id: string
}
interface TestChordFingering {
  fingeringData: { barre: unknown }
}

/** Picks the id of the first library Chord that has at least one barre
 *  ChordFingering — used to verify the Nota/Intervalo barre-splitting
 *  behavior (issue #379). Read-only reference data, same convention as
 *  `getFirstScaleWithFingering` and `chord-changes-exercise-form.spec.ts`. */
export async function getFirstChordWithBarreFingering(): Promise<string> {
  const chords = await api<TestChord[]>('/library/chords')
  for (const chord of chords) {
    const fingerings = await api<TestChordFingering[]>(`/library/chords/${chord.id}/fingerings`)
    if (fingerings.some((f) => f.fingeringData.barre)) return chord.id
  }
  throw new Error('No library Chord with a barre ChordFingering found in this dev instance')
}

/** Composite setup for a `scales`-type exercise rendering a real fretboard
 *  diagram — used to verify Maximized Fretboard Sizing (issue #375).
 *  `scaleId`/`scaleFingerId` reference pre-seeded library data (like the
 *  chord library reused by chord-changes-exercise-form.spec.ts) — read-only
 *  reference data, never created/torn down by the test itself. */
export async function createScalesPractice(
  namePrefix: string,
  scaleId: string,
  scaleFingerId: string,
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'scales',
    categoryIds: [category.id],
    payload: { version: 1, scaleId, scaleFingerId, displayMode: 'note', direction: 'both' },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

export interface FretboardDrillFixture extends PracticeFixture {
  fretboardDrillId: string
}

/** Composite setup for a `fretboard_notes`-type exercise using a real
 *  FretboardDrill configured with a strict subset of strings (never all 6) —
 *  used to verify that string-name labels are shown so the player can tell
 *  which physical strings are in play (issue #381), and that wrong/correct
 *  answer clicks render real, visible colors (issue #383). */
export async function createFretboardNotesPractice(
  namePrefix: string,
  drillOverrides: Record<string, unknown> = {},
  settings: { overrides?: Record<string, unknown> } = {},
): Promise<FretboardDrillFixture> {
  const drill = await api<{ id: string }>('/library/fretboard-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      fretFrom: 0,
      fretTo: 5,
      strings: [1, 2, 3],
      allowedNotes: ['C', 'D', 'E'],
      noteCount: null,
      timer: { mode: 'free' },
      answerMode: { mode: 'pool_only' },
      onWrongAnswer: 'manual_advance',
      ...drillOverrides,
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'fretboard_notes',
    categoryIds: [category.id],
    payload: {
      version: 1,
      fretboardDrillId: drill.id,
      ...(settings.overrides && { overrides: settings.overrides }),
    },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
    fretboardDrillId: drill.id,
  }
}

export async function teardownFretboardNotesPractice(f: FretboardDrillFixture): Promise<void> {
  await teardownPracticeFixture(f)
  await deleteUnlessReferenced(`/library/fretboard-drills/${f.fretboardDrillId}`)
}

export interface TriadShapeDrillFixture extends PracticeFixture {
  triadShapeDrillId: string
}

/** Composite setup for a `triad_shapes`-type exercise (issue #508, ADR-0070)
 *  using a real TriadShapeDrill constrained to a single eligible combination
 *  (roots/qualities/stringSets/inversions each a 1-element array) — makes
 *  the pool draw deterministic (always "C Mayor · Cuerdas 4-3-2 · Raíz") so
 *  the E2E test can assert on exact rendered content instead of "some
 *  triad renders". */
export async function createTriadShapesPractice(
  namePrefix: string,
): Promise<TriadShapeDrillFixture> {
  const drill = await api<{ id: string }>('/library/triad-shape-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      roots: ['C'],
      qualities: ['major'],
      stringSets: ['4-3-2'],
      inversions: ['root'],
      fretFrom: 0,
      fretTo: 22,
      sequenceLength: 8,
      timer: { mode: 'free' },
      beatsPerShape: 4,
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'triad_shapes',
    categoryIds: [category.id],
    payload: { version: 1, triadShapeDrillId: drill.id },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
    triadShapeDrillId: drill.id,
  }
}

export async function teardownTriadShapesPractice(f: TriadShapeDrillFixture): Promise<void> {
  await teardownPracticeFixture(f)
  await deleteUnlessReferenced(`/library/triad-shape-drills/${f.triadShapeDrillId}`)
}

export interface TriadShapeDrillQuickPracticeFixture extends QuickPracticeExerciseFixture {
  triadShapeDrillId: string
}

/** Same as `createTriadShapesPractice` but for Quick Practice (issue #492,
 *  ADR-0067) instead of a Template-generated Practice — no Template/Practice
 *  created ahead of time, matching `createQuickPracticeExercise`. Used to
 *  reproduce Quick Practice's auto-start race (issue: blank execution
 *  screen) — start() firing before the execution component's own async
 *  drill fetch resolves, unlike a Template-generated practice where the
 *  page renders (and the fetch gets time to resolve) well before the user
 *  clicks Empezar. */
export async function createTriadShapesQuickPracticeExercise(
  namePrefix: string,
): Promise<TriadShapeDrillQuickPracticeFixture> {
  const drill = await api<{ id: string }>('/library/triad-shape-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      roots: ['C'],
      qualities: ['major'],
      stringSets: ['4-3-2'],
      inversions: ['root'],
      fretFrom: 0,
      fretTo: 22,
      sequenceLength: 8,
      timer: { mode: 'free' },
      beatsPerShape: 4,
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exerciseName = namePrefix
  const exercise = await createExercise({
    name: exerciseName,
    type: 'triad_shapes',
    categoryIds: [category.id],
    payload: { version: 1, triadShapeDrillId: drill.id },
  })
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    exerciseName,
    triadShapeDrillId: drill.id,
  }
}

/** Unlike `teardownTriadShapesPractice`, the drill is never hard-deleted here
 *  — same reasoning as `teardownQuickPracticeExercise`'s own note: the
 *  exercise this drill belongs to has real completed-practice history by the
 *  end of this test and can only be archived, never deleted, so it goes on
 *  permanently referencing this drill in its payload — a block-on-use 409
 *  (issue #536) the same way a live exercise would. Leaves the drill row
 *  behind, same permanence class as the exercise/category. */
export async function teardownTriadShapesQuickPracticeExercise(
  f: TriadShapeDrillQuickPracticeFixture,
): Promise<void> {
  await teardownQuickPracticeExercise(f)
}

/** Same as `createTriadShapesPractice` but in `metronome` timer mode (issue
 *  #523) — a single eligible triad (deterministic content) with a fast bpm
 *  (240 = 250ms/beat) and beatsPerShape: 1, so the E2E test can observe
 *  real auto-advance within a short, non-flaky wait instead of a click. */
export async function createTriadShapesMetronomePractice(
  namePrefix: string,
): Promise<TriadShapeDrillFixture> {
  const drill = await api<{ id: string }>('/library/triad-shape-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      roots: ['C'],
      qualities: ['major'],
      stringSets: ['4-3-2'],
      inversions: ['root'],
      fretFrom: 0,
      fretTo: 22,
      sequenceLength: 8,
      timer: { mode: 'metronome' },
      beatsPerShape: 1,
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'triad_shapes',
    categoryIds: [category.id],
    bpm: 240,
    payload: { version: 1, triadShapeDrillId: drill.id },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
    triadShapeDrillId: drill.id,
  }
}

export interface TriadDrillFixture extends PracticeFixture {
  triadDrillId: string
  scaleTypeId: string
  scaleId: string
}

/** Composite setup for a `triad_changes`-type exercise (issue #509,
 *  ADR-0070) using a real TriadDrill in `fixed` inversion mode, constrained
 *  to a single degree (I, major) so the pool draw is deterministic — always
 *  "I · C Mayor · Cuerdas 4-3-2 · Raíz". `manual` advance mode (not `bpm`)
 *  so the E2E test can click "Siguiente" deterministically instead of
 *  waiting on a beat-driven timer. */
export async function createTriadChangesPractice(namePrefix: string): Promise<TriadDrillFixture> {
  const scaleType = await createScaleType(`${namePrefix} scale type`)
  const scale = await api<{ id: string }>('/library/scales', {
    method: 'POST',
    body: { root: 'C', scaleTypeId: scaleType.id },
  })
  const drill = await api<{ id: string }>('/library/triad-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      scaleId: scale.id,
      selectedDegrees: [0],
      stringSets: ['4-3-2'],
      inversionMode: 'fixed',
      inversion: 'root',
      fretFrom: 0,
      fretTo: 22,
      sequenceLength: 8,
      advanceMode: 'manual',
      beatsPerChord: 4,
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'triad_changes',
    categoryIds: [category.id],
    payload: { version: 1, triadDrillId: drill.id },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
    triadDrillId: drill.id,
    scaleTypeId: scaleType.id,
    scaleId: scale.id,
  }
}

export async function teardownTriadChangesPractice(f: TriadDrillFixture): Promise<void> {
  await teardownPracticeFixture(f)
  await deleteUnlessReferenced(`/library/triad-drills/${f.triadDrillId}`)
  await deleteUnlessReferenced(`/library/scales/${f.scaleId}`)
  await deleteUnlessReferenced(`/library/scale-types/${f.scaleTypeId}`)
}

export interface TriadDrillQuickPracticeFixture extends QuickPracticeExerciseFixture {
  triadDrillId: string
  scaleTypeId: string
  scaleId: string
}

/** Same as `createTriadChangesPractice` but for Quick Practice (issue #492,
 *  ADR-0067) instead of a Template-generated Practice — see
 *  `createTriadShapesQuickPracticeExercise`'s docstring for why this exists
 *  (the auto-start race a Template-generated practice doesn't hit). */
export async function createTriadChangesQuickPracticeExercise(
  namePrefix: string,
): Promise<TriadDrillQuickPracticeFixture> {
  const scaleType = await createScaleType(`${namePrefix} scale type`)
  const scale = await api<{ id: string }>('/library/scales', {
    method: 'POST',
    body: { root: 'C', scaleTypeId: scaleType.id },
  })
  const drill = await api<{ id: string }>('/library/triad-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      scaleId: scale.id,
      selectedDegrees: [0],
      stringSets: ['4-3-2'],
      inversionMode: 'fixed',
      inversion: 'root',
      fretFrom: 0,
      fretTo: 22,
      sequenceLength: 8,
      advanceMode: 'manual',
      beatsPerChord: 4,
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exerciseName = namePrefix
  const exercise = await createExercise({
    name: exerciseName,
    type: 'triad_changes',
    categoryIds: [category.id],
    payload: { version: 1, triadDrillId: drill.id },
  })
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    exerciseName,
    triadDrillId: drill.id,
    scaleTypeId: scaleType.id,
    scaleId: scale.id,
  }
}

/** Unlike `teardownTriadChangesPractice`, none of the drill/scale/scale-type
 *  are hard-deleted here — same reasoning as
 *  `teardownTriadShapesQuickPracticeExercise`: the exercise permanently
 *  references this drill (real completed-practice history, archive-only).
 *  Deleting the Scale instead of the TriadDrill would sidestep that guard via
 *  `Scale`'s `onDelete: Cascade` relation to `TriadDrill` — silently
 *  orphaning the exercise's payload the same way the guard exists to
 *  prevent, just through a different path. Leaves all three rows behind,
 *  same permanence class as the exercise/category. */
export async function teardownTriadChangesQuickPracticeExercise(
  f: TriadDrillQuickPracticeFixture,
): Promise<void> {
  await teardownQuickPracticeExercise(f)
}

/** Same as createTriadChangesPractice (issue #509) but in `closest`
 *  inversion mode (issue #510) — multiple degrees and string sets so the
 *  pool draw actually varies round to round, letting the E2E test verify
 *  the voice-leading rule keeps consecutive shapes close on the fretboard. */
export async function createTriadChangesClosestPractice(
  namePrefix: string,
): Promise<TriadDrillFixture> {
  const scaleType = await createScaleType(`${namePrefix} scale type`)
  const scale = await api<{ id: string }>('/library/scales', {
    method: 'POST',
    body: { root: 'C', scaleTypeId: scaleType.id },
  })
  const drill = await api<{ id: string }>('/library/triad-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      scaleId: scale.id,
      selectedDegrees: [0, 1, 2, 3, 4, 5],
      stringSets: ['6-5-4', '5-4-3', '4-3-2', '3-2-1'],
      inversionMode: 'closest',
      inversion: null,
      fretFrom: 0,
      fretTo: 22,
      // Comfortably above the 8 rounds the E2E test walks through — the
      // draw counter resets to 1 whenever a sequence reloops (issue #519),
      // so this must outlast the test's own round count or the "Tríada N"
      // assertions would see the reset instead of a monotonic count.
      sequenceLength: 12,
      advanceMode: 'manual',
      beatsPerChord: 4,
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'triad_changes',
    categoryIds: [category.id],
    payload: { version: 1, triadDrillId: drill.id },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
    triadDrillId: drill.id,
    scaleTypeId: scaleType.id,
    scaleId: scale.id,
  }
}

/** Composite setup for a `strumming`-type exercise rendering a real rhythm
 *  grid via an embedded v1 payload (no library StrummingPattern reference
 *  needed) — used to verify Maximized Execution Mode's strumming/
 *  chord_progression scaling gap fix (issue #377). */
export async function createStrummingPractice(namePrefix: string): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'strumming',
    categoryIds: [category.id],
    payload: {
      version: 1,
      timeSignature: '4/4',
      subdivision: 'eighth',
      bars: 1,
      generationMode: 'fixed',
      pattern: [{ beat: 1, stroke: 'down' }],
    },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

/** Composite setup for an exercise carrying a given Success Criterion — used
 *  to verify Maximized Execution Mode's mini criterion widget (only rendered
 *  for `repetitions`/`consecutive_repetitions`). Uses `strumming` (with an
 *  embedded v1 payload, no library reference needed) rather than `free`:
 *  `free` has no visual content and (issue #377) no longer offers the
 *  Maximizar toggle at all, but these tests are about the criterion widget,
 *  not about `free` specifically. */
export async function createPracticeWithCriterion(
  namePrefix: string,
  successCriteria: Record<string, unknown>,
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'strumming',
    categoryIds: [category.id],
    payload: {
      version: 1,
      timeSignature: '4/4',
      subdivision: 'eighth',
      bars: 1,
      generationMode: 'fixed',
      pattern: [{ beat: 1, stroke: 'down' }],
    },
    successCriteria,
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

export interface SpiderwalkDrillFixture extends PracticeFixture {
  spiderwalkDrillId: string
}

/** Composite setup for a `spiderwalk`-type exercise using a real
 *  SpiderwalkDrill with a few explicit Steps (issue #388, ADR-0050) — used to
 *  verify the AlphaTab-driven execution component renders a tab/score and
 *  reacts to the display-mode toggle and fretboard visibility toggle. */
export async function createSpiderwalkPractice(
  namePrefix: string,
): Promise<SpiderwalkDrillFixture> {
  const drill = await api<{ id: string }>('/library/spiderwalk-drills', {
    method: 'POST',
    body: {
      name: `${namePrefix} drill`,
      steps: [
        { finger: 1, fret: 1, string: 6, technique: 'free_picking' },
        { finger: 2, fret: 2, string: 6, technique: 'hammer_on' },
        { finger: 3, fret: 3, string: 5, technique: 'free_picking' },
      ],
    },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'spiderwalk',
    categoryIds: [category.id],
    payload: { version: 1, spiderwalkDrillId: drill.id },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
    spiderwalkDrillId: drill.id,
  }
}

export async function teardownSpiderwalkPractice(f: SpiderwalkDrillFixture): Promise<void> {
  await teardownPracticeFixture(f)
  await deleteUnlessReferenced(`/library/spiderwalk-drills/${f.spiderwalkDrillId}`)
}

/** Hard-deletes the practice, then the template (which cascades away its
 *  Blocks, releasing any exercise pinned to it — see ADR for issue #536's
 *  `pinned_in_template` delete guard), then the exercise, in that order —
 *  each step clears the condition the next one's delete guard checks for.
 *  Category is archived, not deleted, matching how the rest of the app
 *  treats categories (no hard-delete UI for them). */
export async function teardownPracticeFixture(f: PracticeFixture): Promise<void> {
  await deletePractice(f.practiceId)
  await deleteTemplate(f.templateId)
  await deleteExercise(f.exerciseId)
  await archiveCategory(f.categoryId)
}

export interface QuickPracticeExerciseFixture {
  categoryId: string
  exerciseId: string
  exerciseName: string
}

/** A bare category + `free` Exercise, no Template/Practice — Quick Practice
 *  (ADR-0067, issue #492) creates its own Practice directly from the UI
 *  flow at /practices/quick, unlike every other exercise type here which is
 *  pre-wired to a pinned Template + generated Practice. */
export async function createQuickPracticeExercise(
  namePrefix: string,
): Promise<QuickPracticeExerciseFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exerciseName = `${namePrefix} exercise`
  const exercise = await createExercise({
    name: exerciseName,
    type: 'free',
    categoryIds: [category.id],
  })
  return { categoryId: category.id, exerciseId: exercise.id, exerciseName }
}

/** Same as `createQuickPracticeExercise`, but the Exercise carries real
 *  `instructions` HTML and `instructionsGateRecommended: true` — used to
 *  exercise the Instructions Gate overlay (issue #500, ADR-0068) on a Quick
 *  Practice, whose auto-start (ADR-0067) must not bypass an unconfirmed
 *  gate. */
export async function createQuickPracticeExerciseWithInstructionsGate(
  namePrefix: string,
): Promise<QuickPracticeExerciseFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exerciseName = `${namePrefix} exercise`
  const exercise = await createExercise({
    name: exerciseName,
    type: 'free',
    categoryIds: [category.id],
    instructions: '<p>Afina la guitarra antes de empezar.</p>',
    instructionsGateRecommended: true,
  })
  return { categoryId: category.id, exerciseId: exercise.id, exerciseName }
}

/** Unlike `teardownPracticeFixture`, there is no Practice to delete here —
 *  a Quick Practice is created (and, in these tests, completed) through the
 *  real UI flow, and a completed Practice cannot be deleted at all (only a
 *  `pending` one can, via DiscardPractice) — matching production semantics,
 *  where completed history is permanent. The Exercise/Category are still
 *  archivable: ArchiveExercise only blocks on *pending* Practices. */
export async function teardownQuickPracticeExercise(
  f: QuickPracticeExerciseFixture,
): Promise<void> {
  await archiveExercise(f.exerciseId)
  await archiveCategory(f.categoryId)
}

export interface TestChordFull {
  id: string
  name: string
}

export async function createChord(
  name: string,
  difficulty: number | null = null,
): Promise<TestChordFull> {
  return api<TestChordFull>('/library/chords', {
    method: 'POST',
    body: { name, root: null, quality: null, difficulty, tags: [] },
  })
}

export async function deleteChord(id: string): Promise<void> {
  await deleteUnlessReferenced(`/library/chords/${id}`)
}

export interface ChordChangesQuickPracticeFixture extends QuickPracticeExerciseFixture {
  chordId: string
  fingeringId: string
}

/** A chord with one pinned fingering plus a `chord_changes` Exercise
 *  referencing it, for Quick Practice (ADR-0067, issue #492) — the
 *  auto-start race a Template-generated practice doesn't hit (issue #540:
 *  ngOnInit's async chord/fingering fetch used to stomp the phase set by an
 *  auto-start start() call that fired before it resolved). Pinning a
 *  fingering (unlike `createChordChangesPractice` if it existed without
 *  one) is what actually exercises the diagram render, not just the name. */
export async function createChordChangesQuickPracticeExercise(
  namePrefix: string,
): Promise<ChordChangesQuickPracticeFixture> {
  // chord_changes requires at least 2 chords in the pool — both pinned to a
  // fingering so the diagram assertion holds regardless of which one the
  // sequence starts on.
  const chord = await createChord(`${namePrefix} chord A`)
  const chordB = await createChord(`${namePrefix} chord B`)
  const fingering = await api<{ id: string }>(`/library/chords/${chord.id}/fingerings`, {
    method: 'POST',
    body: { label: 'Open', fingeringData: OPEN_FINGERING_DATA },
  })
  const fingeringB = await api<{ id: string }>(`/library/chords/${chordB.id}/fingerings`, {
    method: 'POST',
    body: { label: 'Open', fingeringData: OPEN_FINGERING_DATA },
  })
  const category = await createCategory(`${namePrefix} category`)
  const exerciseName = namePrefix
  const exercise = await createExercise({
    name: exerciseName,
    type: 'chord_changes',
    categoryIds: [category.id],
    payload: {
      version: 1,
      chords: [
        { chordId: chord.id, fingeringId: fingering.id },
        { chordId: chordB.id, fingeringId: fingeringB.id },
      ],
      sequenceType: 'sequential',
      generationMode: 'random',
      sequence: null,
      randomConstraints: { sequenceLength: 4 },
    },
  })
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    exerciseName,
    chordId: chord.id,
    fingeringId: fingering.id,
  }
}

/** Same reasoning as `teardownTriadChangesQuickPracticeExercise`: the
 *  exercise permanently references this chord via completed-practice
 *  history (archive-only), so only the exercise/category are archived —
 *  the chord/fingering are left behind. */
export async function teardownChordChangesQuickPracticeExercise(
  f: ChordChangesQuickPracticeFixture,
): Promise<void> {
  await teardownQuickPracticeExercise(f)
}

export interface TestMetronomePreset {
  id: string
  name: string
}

export async function createMetronomePreset(
  name: string,
  overrides: Record<string, unknown> = {},
): Promise<TestMetronomePreset> {
  return api<TestMetronomePreset>('/metronome/presets', {
    method: 'POST',
    body: {
      name,
      mode: 'basic',
      timeSignature: '4/4',
      beats: [{ subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }],
      ...overrides,
    },
  })
}

export async function deleteMetronomePreset(id: string): Promise<void> {
  await deleteUnlessReferenced(`/metronome/presets/${id}`)
}

export interface TestStrummingPattern {
  id: string
  name: string
}

export async function createStrummingPattern(name: string): Promise<TestStrummingPattern> {
  return api<TestStrummingPattern>('/library/strumming-patterns', {
    method: 'POST',
    body: {
      name,
      timeSignature: '4/4',
      subdivision: 'sixteenth',
      bars: 1,
      generationMode: 'fixed',
      pattern: [
        { beat: 4, stroke: 'down' },
        { beat: 6, stroke: 'up' },
      ],
      randomConstraints: null,
    },
  })
}

export async function deleteStrummingPattern(id: string): Promise<void> {
  await deleteUnlessReferenced(`/library/strumming-patterns/${id}`)
}

export interface TestChordProgression {
  id: string
  name: string
}

export async function createChordProgression(
  name: string,
  chordId: string,
): Promise<TestChordProgression> {
  return api<TestChordProgression>('/library/chord-progressions', {
    method: 'POST',
    body: { name, chords: [{ chordId, fingeringId: null }], key: 'C' },
  })
}

export async function deleteChordProgression(id: string): Promise<void> {
  await deleteUnlessReferenced(`/library/chord-progressions/${id}`)
}

export interface TestScaleType {
  id: string
  name: string
}

export async function createScaleType(name: string): Promise<TestScaleType> {
  return api<TestScaleType>('/library/scale-types', {
    method: 'POST',
    body: { name, intervals: [0, 2, 4, 5, 7, 9, 11] },
  })
}

export async function deleteScaleType(id: string): Promise<void> {
  await api(`/library/scale-types/${id}`, { method: 'DELETE' })
}

export interface TestScaleFull {
  id: string
  root: string
  scaleTypeId: string
  name: string
}

export async function createScale(root: string, scaleTypeId: string): Promise<TestScaleFull> {
  return api<TestScaleFull>('/library/scales', {
    method: 'POST',
    body: { root, scaleTypeId },
  })
}

export async function deleteScale(id: string): Promise<void> {
  await api(`/library/scales/${id}`, { method: 'DELETE' })
}

export interface TestTriadShapeDrill {
  id: string
  name: string
}

export async function createTriadShapeDrill(name: string): Promise<TestTriadShapeDrill> {
  return api<TestTriadShapeDrill>('/library/triad-shape-drills', {
    method: 'POST',
    body: {
      name,
      roots: ['C'],
      qualities: ['major'],
      stringSets: ['4-3-2'],
      inversions: ['root'],
      fretFrom: 0,
      fretTo: 12,
      sequenceLength: 8,
      timer: { mode: 'free' },
      beatsPerShape: 4,
    },
  })
}

export async function deleteTriadShapeDrill(id: string): Promise<void> {
  await deleteUnlessReferenced(`/library/triad-shape-drills/${id}`)
}

const OPEN_FINGERING_DATA = {
  version: 1,
  startFret: 1,
  strings: Array.from({ length: 6 }, () => ({ type: 'open' })),
  barre: null,
}

/** Tags one ChordFingering on `chordId` with the given CAGED letter (ADR-0054)
 *  — used by tests that need a `caged` exercise to have at least one
 *  practicable shape without relying on seed data, which does not yet tag
 *  any fingerings (tracked as separate follow-up work). */
export async function createCagedFingering(
  chordId: string,
  cagedShape: 'C' | 'A' | 'G' | 'E' | 'D',
): Promise<{ id: string }> {
  return api<{ id: string }>(`/library/chords/${chordId}/fingerings`, {
    method: 'POST',
    body: { label: `${cagedShape} shape`, fingeringData: OPEN_FINGERING_DATA, cagedShape },
  })
}

export interface CagedPracticeFixture extends PracticeFixture {
  chordId: string
}

/** Composite setup for the CAGED execution component (issue #431): a chord
 *  with two CAGED-tagged fingerings, a `caged` exercise selecting both
 *  shapes in manual advance mode (deterministic — no BPM timer racing the
 *  test), a pinned template, and a generated practice ready to execute. */
export async function createCagedPractice(namePrefix: string): Promise<CagedPracticeFixture> {
  const chord = await createChord(`${namePrefix} chord`)
  await createCagedFingering(chord.id, 'C')
  await createCagedFingering(chord.id, 'A')
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'caged',
    categoryIds: [category.id],
    payload: {
      version: 1,
      chordId: chord.id,
      selectedShapes: ['C', 'A'],
      sequenceType: 'fixed',
      advanceMode: 'manual',
      beatsPerShape: 4,
    },
  })
  const template = await createPinnedTemplate(`${namePrefix} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
    chordId: chord.id,
  }
}

export async function teardownCagedPractice(f: CagedPracticeFixture): Promise<void> {
  await teardownPracticeFixture(f)
  await deleteChord(f.chordId)
}

export interface TestTriadShapeNote {
  string: number
  fretOffset: number
}

export interface TestTriadShape {
  id: string
  quality: string
  stringSet: string
  inversion: string
  notes: TestTriadShapeNote[]
}

/** TriadShape rows are fixed Initial Content (48 combos, no create/delete —
 *  see ADR-0070) — there's nothing to create or tear down. Picks the one
 *  deterministic combo (major/4-3-2/root) rather than "the first one found",
 *  so tests can rely on which quality tab and grid cell it lives under. */
export async function getMajorTriadShape(): Promise<TestTriadShape> {
  const shapes = await api<TestTriadShape[]>('/library/triad-shapes')
  const shape = shapes.find(
    (s) => s.quality === 'major' && s.stringSet === '4-3-2' && s.inversion === 'root',
  )
  if (!shape) throw new Error('major/4-3-2/root TriadShape not found in this dev instance')
  return shape
}

export async function restoreTriadShape(id: string): Promise<TestTriadShape> {
  return api<TestTriadShape>(`/library/triad-shapes/${id}/restore`, { method: 'POST' })
}

export interface TestPracticeExecutions {
  plannedExercises: {
    variationId: string | null
    snapshotVariationName: string | null
    snapshotBpm: number | null
    execution: { durationSeconds: number | null } | null
  }[]
}

export async function getPractice(id: string): Promise<TestPracticeExecutions> {
  return api<TestPracticeExecutions>(`/practices/${id}`)
}

export async function createFretboardDrill(name: string): Promise<{ id: string }> {
  return api<{ id: string }>('/library/fretboard-drills', {
    method: 'POST',
    body: {
      name,
      fretFrom: 0,
      fretTo: 5,
      strings: [1, 2, 3],
      allowedNotes: ['C', 'D', 'E'],
      noteCount: null,
      timer: { mode: 'free' },
      answerMode: { mode: 'pool_only' },
      onWrongAnswer: 'manual_advance',
    },
  })
}

export async function createVariation(
  exerciseId: string,
  body: { name: string; bpm?: number },
): Promise<{ id: string }> {
  return api<{ id: string }>(`/exercises/${exerciseId}/variations`, { method: 'POST', body })
}

export async function updateVariationBpm(
  exerciseId: string,
  variationId: string,
  bpm: number,
): Promise<void> {
  await api(`/exercises/${exerciseId}/variations/${variationId}`, {
    method: 'PATCH',
    body: { bpm },
  })
}

export async function findTemplateByName(name: string): Promise<TestTemplate> {
  const templates = await api<TestTemplate[]>('/templates')
  const found = templates.find((t) => t.name === name)
  if (!found) throw new Error(`Template not found: ${name}`)
  return found
}

export async function updateStrummingPatternCells(
  id: string,
  pattern: { beat: number; stroke: string }[],
): Promise<void> {
  await api(`/library/strumming-patterns/${id}`, { method: 'PUT', body: { pattern } })
}

export async function getVariations(exerciseId: string): Promise<{ id: string; name: string }[]> {
  return api(`/exercises/${exerciseId}/variations`)
}

export interface TestExerciseType {
  type: string
  creatable: boolean
}

export async function getExerciseTypes(): Promise<TestExerciseType[]> {
  return api('/exercise-types')
}

export async function getExerciseTypeExample(type: string): Promise<Record<string, unknown>> {
  return (await api<{ example: Record<string, unknown> }>(`/exercise-types/${type}`)).example
}

/** The seed has no triad drills, so a test that needs one creates it. */
export async function createLibraryDrill(
  path: 'triad-shape-drills' | 'triad-drills',
  name: string,
  scaleId: string,
): Promise<string> {
  const common = { name, stringSets: ['4-3-2'], fretFrom: 0, fretTo: 22, sequenceLength: 8 }
  const body =
    path === 'triad-shape-drills'
      ? {
          ...common,
          roots: ['C'],
          qualities: ['major'],
          inversions: ['root'],
          timer: { mode: 'free' },
          beatsPerShape: 1,
        }
      : {
          ...common,
          scaleId,
          selectedDegrees: [0],
          inversionMode: 'fixed',
          inversion: 'root',
          advanceMode: 'manual',
          beatsPerChord: 4,
        }
  return (await api<{ id: string }>(`/library/${path}`, { method: 'POST', body })).id
}

export async function deleteLibraryDrill(path: string, id: string): Promise<void> {
  await api(`/library/${path}/${id}`, { method: 'DELETE' })
}

export async function getFirstLibraryId(path: string): Promise<string> {
  const [first] = await api<{ id: string }[]>(`/library/${path}`)
  if (!first) throw new Error(`No library item found under /library/${path}`)
  return first.id
}

export async function getExercise(
  id: string,
): Promise<{ name: string; payload: Record<string, unknown> }> {
  return api<{ name: string; payload: Record<string, unknown> }>(`/exercises/${id}`)
}

export async function getVariationPayloads(exerciseId: string): Promise<unknown[]> {
  const variations = await api<{ payload: unknown }[]>(`/exercises/${exerciseId}/variations`)
  return variations.map((v) => v.payload)
}
