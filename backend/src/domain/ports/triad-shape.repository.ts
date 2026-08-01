import type { TriadShape, TriadShapeNote } from '../model/triad-shape.entity.js'

export interface UpdateTriadShapeData {
  notes: TriadShapeNote[]
}

export interface TriadShapeRepository {
  findAll(): Promise<TriadShape[]>
  findById(id: string): Promise<TriadShape | null>
  update(id: string, data: UpdateTriadShapeData): Promise<TriadShape>
}
