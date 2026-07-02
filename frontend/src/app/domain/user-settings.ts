export interface ExecutionKeybindings {
  increment: string
  reset: string
  fail: string
  register: string
  skip: string
  nextNote: string
}

export const DEFAULT_KEYBINDINGS: ExecutionKeybindings = {
  increment: 'Space',
  reset: 'r',
  fail: 'f',
  register: 'Enter',
  skip: 's',
  nextNote: 'n',
}

export interface UserSettings {
  id: string
  level: string
  weeklyGoalCount: number
  defaultBpmProgressionStep: number
  weakPointExecutionCount: number
  masteryThreshold: number
  importBackupRetention: number
  defaultOptimalTemplateId: string | null
  keybindings: ExecutionKeybindings | null
  createdAt: string
  updatedAt: string
}
