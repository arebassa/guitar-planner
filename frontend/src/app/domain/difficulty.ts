export const DIFFICULTY_VALUES = [1, 2, 3, 4, 5] as const
export type Difficulty = (typeof DIFFICULTY_VALUES)[number]
