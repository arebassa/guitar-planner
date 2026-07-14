import { ExerciseTypeRegistryService } from './exercise-type-registry.service'

describe('ExerciseTypeRegistryService — Maximized Execution Mode gating (issue #377)', () => {
  const registry = new ExerciseTypeRegistryService()

  it.each([
    'strumming',
    'scales',
    'chord_progression',
    'chord_changes',
    'fretboard_notes',
    'fretboard_sweep',
    'degree_changes',
    'sight_reading',
    'guitar_pro',
  ])('marks %s as hasMaximizableContent (renders an enlargeable visual diagram)', (typeId) => {
    expect(registry.resolve(typeId)?.hasMaximizableContent).toBe(true)
  })

  it.each(['free', 'repertoire'])(
    'leaves %s without hasMaximizableContent (no visual content to enlarge)',
    (typeId) => {
      expect(registry.resolve(typeId)?.hasMaximizableContent).toBeFalsy()
    },
  )
})
