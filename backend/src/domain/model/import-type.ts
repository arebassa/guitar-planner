export const IMPORT_TYPE = {
  FULL: 'full',
  BY_ENTITY: 'by_entity',
} as const

export type ImportType = (typeof IMPORT_TYPE)[keyof typeof IMPORT_TYPE]
