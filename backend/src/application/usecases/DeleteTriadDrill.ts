import type { TriadDrillRepository } from '../../domain/ports/triad-drill.repository.js'

export interface DeleteTriadDrillResult {
  affectedExercises: number
}

export class DeleteTriadDrill {
  constructor(private readonly repo: TriadDrillRepository) {}

  async execute(id: string): Promise<DeleteTriadDrillResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Triad drill not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
