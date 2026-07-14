import { readFile } from 'node:fs/promises'

// Real API calls against the running dev backend (ADR-0048) — each test
// creates its own data here and tears it down again in afterEach/afterAll,
// never depending on specific pre-existing rows.
const API_URL = process.env['API_URL'] ?? 'http://backend:3000'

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

export async function createCategory(name: string): Promise<TestCategory> {
  return api<TestCategory>('/categories', {
    method: 'POST',
    body: { name, type: 'exercise', parentId: null },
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
    },
  })
}

export async function archiveExercise(id: string): Promise<void> {
  await api(`/exercises/${id}/archive`, { method: 'POST' })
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

export interface TestTemplate {
  id: string
  name: string
}

/** Creates a template with a single pinned block referencing `exerciseId` —
 *  bypasses the Selection Algorithm entirely (ADR-0035), so the generated
 *  practice deterministically contains exactly this exercise. */
export async function createPinnedTemplate(
  name: string,
  exerciseId: string,
): Promise<TestTemplate> {
  return api<TestTemplate>('/templates', {
    method: 'POST',
    body: {
      name,
      restBetweenExercises: false,
      blocks: [
        {
          mode: 'pinned',
          exerciseId,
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

/** Same as createPinnedTemplate, but with one pinned block per exerciseId —
 *  the generated practice deterministically contains all of them, in order. */
export async function createPinnedTemplateMulti(
  name: string,
  exerciseIds: string[],
): Promise<TestTemplate> {
  return api<TestTemplate>('/templates', {
    method: 'POST',
    body: {
      name,
      restBetweenExercises: false,
      blocks: exerciseIds.map((exerciseId, i) => ({
        mode: 'pinned',
        exerciseId,
        durationMode: 'fixed',
        durationSeconds: 300,
        minExercises: 1,
        maxExercises: 1,
        order: i + 1,
      })),
    },
  })
}

export async function archiveTemplate(id: string): Promise<void> {
  await api(`/templates/${id}/archive`, { method: 'POST' })
}

export interface TestPractice {
  id: string
}

export async function generatePractice(templateId: string): Promise<TestPractice> {
  const practices = await api<TestPractice[]>(`/templates/${templateId}/practices?count=1`, {
    method: 'POST',
  })
  return practices[0]
}

export async function deletePractice(id: string): Promise<void> {
  await api(`/practices/${id}`, { method: 'DELETE' })
}

/** Only a 'pending' practice can be discarded (DiscardPractice) — a started
 *  one must instead be completed to leave a clean terminal state (never left
 *  'in_progress', which would otherwise show as a stray active-practice
 *  banner elsewhere in the app). */
export async function startPractice(id: string): Promise<void> {
  await api(`/practices/${id}/start`, { method: 'POST' })
}

export async function completePractice(id: string): Promise<void> {
  await api(`/practices/${id}/complete`, { method: 'POST' })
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

/** Composite setup for a `free`-type exercise carrying a given Success
 *  Criterion — used to verify Maximized Execution Mode's mini criterion
 *  widget (only rendered for `repetitions`/`consecutive_repetitions`). */
export async function createPracticeWithCriterion(
  namePrefix: string,
  successCriteria: Record<string, unknown>,
): Promise<PracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const exercise = await createExercise({
    name: namePrefix,
    type: 'free',
    categoryIds: [category.id],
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

export async function teardownPracticeFixture(f: PracticeFixture): Promise<void> {
  await deletePractice(f.practiceId)
  await archiveTemplate(f.templateId)
  await archiveExercise(f.exerciseId)
  await archiveCategory(f.categoryId)
}

export interface MultiPracticeFixture {
  categoryId: string
  exerciseIds: string[]
  templateId: string
  practiceId: string
}

/** Composite setup for a practice with 2 `free`-type exercises in a fixed
 *  order — used to verify Maximized Execution Mode resets automatically once
 *  the current exercise actually advances. */
export async function createTwoExercisePractice(namePrefix: string): Promise<MultiPracticeFixture> {
  const category = await createCategory(`${namePrefix} category`)
  const first = await createExercise({
    name: `${namePrefix} 1`,
    type: 'free',
    categoryIds: [category.id],
  })
  const second = await createExercise({
    name: `${namePrefix} 2`,
    type: 'free',
    categoryIds: [category.id],
  })
  const template = await createPinnedTemplateMulti(`${namePrefix} template`, [first.id, second.id])
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseIds: [first.id, second.id],
    templateId: template.id,
    practiceId: practice.id,
  }
}

/** Unlike teardownPracticeFixture, never attempts to discard the practice —
 *  this fixture type is used for scenarios that call startPractice(), and a
 *  started practice can no longer be discarded (only completed, which the
 *  caller is expected to have already done before tearing down). */
export async function teardownMultiPracticeFixture(f: MultiPracticeFixture): Promise<void> {
  await archiveTemplate(f.templateId)
  for (const id of f.exerciseIds) await archiveExercise(id)
  await archiveCategory(f.categoryId)
}
