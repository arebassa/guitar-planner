import type { PrismaClient } from '@prisma/client'
import type { LibraryKind } from '../../../domain/ports/exercise-type.port.js'
import type { LibraryReferencePort } from '../../../domain/ports/library-reference.port.js'

export class DatabaseLibraryReferenceAdapter implements LibraryReferencePort {
  constructor(private readonly prisma: PrismaClient) {}

  async exists(kind: LibraryKind, id: string, parentId?: string): Promise<boolean> {
    return (await this.counters[kind](id, parentId)) > 0
  }

  private readonly counters: Record<LibraryKind, (id: string, parent?: string) => Promise<number>> =
    {
      chord: (id) => this.prisma.chord.count({ where: { id } }),
      chord_fingering: (id, chordId) =>
        this.prisma.chordFingering.count({ where: { id, chordId } }),
      scale: (id) => this.prisma.scale.count({ where: { id } }),
      scale_fingering: (id, scaleId) =>
        this.prisma.scaleFingering.count({ where: { id, scaleId } }),
      strumming_pattern: (id) => this.prisma.strummingPattern.count({ where: { id } }),
      fretboard_drill: (id) => this.prisma.fretboardDrill.count({ where: { id } }),
      sweep_drill: (id) => this.prisma.sweepDrill.count({ where: { id } }),
      degrees_drill: (id) => this.prisma.degreesDrill.count({ where: { id } }),
      spiderwalk_drill: (id) => this.prisma.spiderwalkDrill.count({ where: { id } }),
      triad_shape_drill: (id) => this.prisma.triadShapeDrill.count({ where: { id } }),
      triad_drill: (id) => this.prisma.triadDrill.count({ where: { id } }),
    }
}
