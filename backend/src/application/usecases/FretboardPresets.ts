import { creationSource } from '../../domain/model/content-source.js'
import { FRETBOARD_PRESETS } from '../../domain/model/fretboard-presets.js'
import type {
  CustomPreset,
  FretboardPresetRepository,
  PresetKind,
} from '../../domain/ports/fretboard-preset.repository.js'
import {
  presetView,
  validatePresetDefinition,
  type PresetView,
} from '../../domain/services/fretboard-config.service.js'

export interface PresetInput {
  kind: PresetKind
  name: string
  description?: string
  zone?: unknown
  settings?: unknown
  source?: unknown
}

const fail = (status: number, message: string): never => {
  throw Object.assign(new Error(message), { status })
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export class ListFretboardPresets {
  constructor(private readonly repo: FretboardPresetRepository) {}

  async execute(): Promise<PresetView[]> {
    const custom = await this.repo.findAll()
    return [
      ...FRETBOARD_PRESETS.map((preset) => ({ ...preset, factory: true })),
      ...custom.map(presetView),
    ]
  }
}

/** Names are unique within their kind, factory presets included. */
async function checkName(
  repo: FretboardPresetRepository,
  kind: PresetKind,
  name: unknown,
  ownId?: string,
): Promise<string> {
  if (typeof name !== 'string' || !name.trim()) return fail(422, 'Name is required')
  const taken = [...FRETBOARD_PRESETS, ...(await repo.findAll())].some(
    (p) => p.kind === kind && p.id !== ownId && sameName(p.name, name),
  )
  if (taken) fail(409, `There is already a ${kind} preset called "${name.trim()}"`)
  return name.trim()
}

export class CreateFretboardPreset {
  constructor(private readonly repo: FretboardPresetRepository) {}

  async execute(input: PresetInput): Promise<PresetView> {
    const { kind } = input
    if (kind !== 'zone' && kind !== 'practice') fail(422, 'kind must be zone or practice')
    const name = await checkName(this.repo, kind, input.name)
    const definition = await validatePresetDefinition(
      kind,
      kind === 'zone' ? input.zone : input.settings,
    )
    const created = await this.repo.create({
      kind,
      name,
      description: input.description?.trim() ?? '',
      definition,
      source: creationSource(input.source),
    })
    return presetView(created)
  }
}

/** Custom presets only. Generated Practices keep the settings they froze. */
export class UpdateFretboardPreset {
  constructor(private readonly repo: FretboardPresetRepository) {}

  async execute(id: string, input: Partial<PresetInput>): Promise<PresetView> {
    if (FRETBOARD_PRESETS.some((p) => p.id === id)) fail(422, 'Factory presets cannot be edited')
    const preset: CustomPreset | null = await this.repo.findById(id)
    if (!preset) return fail(404, 'Preset not found')
    const stated = preset.kind === 'zone' ? input.zone : input.settings
    const updated = await this.repo.update(id, {
      ...(input.name !== undefined && {
        name: await checkName(this.repo, preset.kind, input.name, id),
      }),
      ...(input.description !== undefined && { description: input.description.trim() }),
      ...(stated !== undefined && {
        definition: await validatePresetDefinition(preset.kind, stated),
      }),
    })
    return presetView(updated)
  }
}
