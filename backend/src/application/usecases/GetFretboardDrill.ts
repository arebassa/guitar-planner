import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'
import type { FretboardDrill } from '../../domain/model/fretboard-drill.entity.js'

export class GetFretboardDrill {
  constructor(private readonly repo: FretboardDrillRepository) {}

  async execute(id: string): Promise<FretboardDrill> {
    const drill = await this.repo.findById(id)
    if (!drill) {
      throw Object.assign(new Error('Fretboard drill not found'), { status: 404 })
    }
    return drill
  }
}
