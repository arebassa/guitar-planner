import type { ScaleType, ScaleTypeWithCount } from '../model/scale-type.entity.js'

export interface CreateScaleTypeData {
  name: string
  intervals: number[]
}

export interface UpdateScaleTypeData {
  name?: string
  intervals?: number[]
}

export interface ScaleTypeFilterParams {
  q?: string
}

export interface ScaleTypeRepository {
  create(data: CreateScaleTypeData): Promise<ScaleType>
  findAll(params?: ScaleTypeFilterParams): Promise<ScaleTypeWithCount[]>
  findById(id: string): Promise<ScaleTypeWithCount | null>
  update(id: string, data: UpdateScaleTypeData): Promise<ScaleType>
  delete(id: string): Promise<void>
  countScales(id: string): Promise<number>
}
