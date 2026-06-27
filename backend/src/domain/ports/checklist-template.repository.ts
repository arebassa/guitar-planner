import type { ChecklistTemplate } from '../model/checklist-template.entity.js'

export interface CreateChecklistTemplateData {
  name: string
  description?: string | null
  tags?: string[]
  items: string[]
}

export type UpdateChecklistTemplateData = Partial<CreateChecklistTemplateData>

export interface ChecklistTemplateRepository {
  create(data: CreateChecklistTemplateData): Promise<ChecklistTemplate>
  findAll(q?: string, tag?: string): Promise<ChecklistTemplate[]>
  findById(id: string): Promise<ChecklistTemplate | null>
  getTags(): Promise<string[]>
  update(id: string, data: UpdateChecklistTemplateData): Promise<ChecklistTemplate>
  delete(id: string): Promise<void>
}
