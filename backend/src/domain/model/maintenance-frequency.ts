export const MAINTENANCE_FREQUENCY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
} as const

export type MaintenanceFrequency =
  (typeof MAINTENANCE_FREQUENCY)[keyof typeof MAINTENANCE_FREQUENCY]
