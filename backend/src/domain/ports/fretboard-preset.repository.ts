import type { ContentSource } from '../model/content-source.js'

export type PresetKind = 'zone' | 'practice'

export interface CustomPreset {
  id: string
  kind: PresetKind
  name: string
  description: string
  /** The Zone, or the practice settings. */
  definition: unknown
  source: ContentSource
}

export type NewCustomPreset = Omit<CustomPreset, 'id'>
export type CustomPresetChanges = Partial<Pick<CustomPreset, 'name' | 'description' | 'definition'>>

export interface FretboardPresetRepository {
  findAll(): Promise<CustomPreset[]>
  findById(id: string): Promise<CustomPreset | null>
  create(data: NewCustomPreset): Promise<CustomPreset>
  update(id: string, changes: CustomPresetChanges): Promise<CustomPreset>
}
