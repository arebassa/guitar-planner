export const USER_LEVEL = {
  BEGINNER: 'beginner',
  INTERMEDIATE: 'intermediate',
  ADVANCED: 'advanced',
} as const

export type UserLevel = (typeof USER_LEVEL)[keyof typeof USER_LEVEL]
