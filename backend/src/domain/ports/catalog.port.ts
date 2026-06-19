export type CatalogName = 'repertoire_status' | 'inclusion_reason'

export const CATALOG_NAMES: ReadonlyArray<CatalogName> = [
  'repertoire_status',
  'inclusion_reason',
]

export function isCatalogName(value: string): value is CatalogName {
  return (CATALOG_NAMES as ReadonlyArray<string>).includes(value)
}

export interface CatalogEntry {
  key: string
  i18nKey: string
  sortOrder: number
}

export interface CatalogPort {
  getValues(catalog: CatalogName): Promise<ReadonlyArray<CatalogEntry>>
}
