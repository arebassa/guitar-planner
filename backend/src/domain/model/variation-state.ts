export const VARIATION_STATE = {
  PROPOSED: 'proposed',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
} as const

export type VariationState = (typeof VARIATION_STATE)[keyof typeof VARIATION_STATE]
