import type { Tip } from '../model/tip.entity.js'

export interface CreateTipData {
  content: string
  categoryId?: string | null
  weight?: number
}

export interface UpdateTipData {
  content?: string
  categoryId?: string | null
  weight?: number
  active?: boolean
}

export interface TipRepository {
  create(data: CreateTipData): Promise<Tip>
  findAll(): Promise<Tip[]>
  findById(id: string): Promise<Tip | null>
  findActive(categoryId?: string | null): Promise<Tip[]>
  update(id: string, data: UpdateTipData): Promise<Tip>
  delete(id: string): Promise<void>
  recordShown(id: string): Promise<Tip>
}
