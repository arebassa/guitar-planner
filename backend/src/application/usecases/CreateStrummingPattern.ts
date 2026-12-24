import { creationSource } from '../../domain/model/content-source.js'
import type {
  StrummingPatternRepository,
  CreateStrummingPatternData,
} from '../../domain/ports/strumming-pattern.repository.js'
import { validateStrummingPattern } from '../../domain/model/strumming-pattern.entity.js'
import type { StrummingPattern } from '../../domain/model/strumming-pattern.entity.js'

export class CreateStrummingPattern {
  constructor(private readonly repo: StrummingPatternRepository) {}

  async execute(data: CreateStrummingPatternData): Promise<StrummingPattern> {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Strumming pattern name is required'), { status: 400 })
    }
    validateStrummingPattern(data)
    return this.repo.create({ ...data, source: creationSource(data.source) })
  }
}
