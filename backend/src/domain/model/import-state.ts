export const IMPORT_STATE = {
  VALIDATING: 'validating',
  WITH_ERRORS: 'with_errors',
  PENDING_CONFIRMATION: 'pending_confirmation',
  APPLIED: 'applied',
  CANCELLED: 'cancelled',
} as const

export type ImportState = (typeof IMPORT_STATE)[keyof typeof IMPORT_STATE]
