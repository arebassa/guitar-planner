import type { CagedShapeLetter } from './chord-fingering.entity.js'

export interface Chord {
  readonly id: string
  readonly name: string
  readonly root: string | null
  readonly quality: string | null
  readonly difficulty: number | null
  readonly tags: string[]
  readonly fingeringsCount: number
  readonly cagedShapesCovered: CagedShapeLetter[]
  readonly createdAt: Date
  readonly updatedAt: Date
}
