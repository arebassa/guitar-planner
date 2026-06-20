export const CATEGORY_TYPE = {
  EXERCISE: 'exercise',
  TIP: 'tip',
  SHARED: 'shared',
} as const

export type CategoryType = (typeof CATEGORY_TYPE)[keyof typeof CATEGORY_TYPE]
