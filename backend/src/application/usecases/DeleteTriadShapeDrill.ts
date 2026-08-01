import type { TriadShapeDrillRepository } from '../../domain/ports/triad-shape-drill.repository.js'

export interface DeleteTriadShapeDrillResult {
  affectedExercises: number
}

export class DeleteTriadShapeDrill {
  constructor(private readonly repo: TriadShapeDrillRepository) {}

  async execute(id: string): Promise<DeleteTriadShapeDrillResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Triad shape drill not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
