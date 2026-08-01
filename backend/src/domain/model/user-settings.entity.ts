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

export type GuitarProDisplaySize = 'compact' | 'comfortable' | 'full'
/** AlphaTab `display.scale` as a percentage (50–200, step 5) — a slider, not a fixed set of values. */
export type GuitarProDisplayZoom = number
export type HeatmapColorScheme = 'singleAccent' | 'cyanRed' | 'cyanAmberRed' | 'categorical'
export type HeatmapLabelMode = 'none' | 'count' | 'note' | 'interval'
export type HeatmapRootSource = 'auto' | 'manual'
export type ChromaticRoot =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B'

export interface GuitarProDisplayPreferences {
  size: GuitarProDisplaySize
  zoom: GuitarProDisplayZoom
  showChordDiagrams: boolean
  heatmapColorScheme: HeatmapColorScheme
  heatmapLabelMode: HeatmapLabelMode
  heatmapRootSource: HeatmapRootSource
  heatmapManualRoot: ChromaticRoot
}

export const DEFAULT_GUITAR_PRO_DISPLAY: GuitarProDisplayPreferences = {
  size: 'comfortable',
  zoom: 100,
  showChordDiagrams: true,
  heatmapColorScheme: 'singleAccent',
  heatmapLabelMode: 'none',
  heatmapRootSource: 'auto',
  heatmapManualRoot: 'C',
}

export type InstructionsGatePreference = 'respect_exercise' | 'always' | 'never'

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
  guitarProDisplay: GuitarProDisplayPreferences | null
  defaultMetronomePresetId: string | null
  metronomeVolume: number
  metronomeMuted: boolean
  instructionsGatePreference: InstructionsGatePreference
  createdAt: Date
  updatedAt: Date
}
