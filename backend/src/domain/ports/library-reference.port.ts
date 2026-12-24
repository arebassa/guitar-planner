import type { LibraryKind } from './exercise-type.port.js'

export interface LibraryReferencePort {
  /** With `parentId`, the item must also belong to it (a fingering to its chord or scale). */
  exists(kind: LibraryKind, id: string, parentId?: string): Promise<boolean>
}
