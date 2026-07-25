import { CagedExerciseTypePlugin } from './caged-exercise-type.plugin'
import { CagedExecutionComponent } from './caged-execution.component'

describe('CagedExerciseTypePlugin', () => {
  const plugin = new CagedExerciseTypePlugin()

  it('has the correct typeId', () => {
    expect(plugin.typeId).toBe('caged')
  })

  it('has an execution component and supports Maximized Execution Mode (issue #431)', () => {
    expect(plugin.executionComponent).toBe(CagedExecutionComponent)
    expect(plugin.hasMaximizableContent).toBe(true)
  })

  it('has no screen/pdf component yet (deferred follow-up work, ADR-0054)', () => {
    expect(plugin.screenComponent).toBeUndefined()
    expect(plugin.pdfComponent).toBeUndefined()
  })

  it('returns the empty-placeholder default payload', () => {
    expect(plugin.defaultPayload()).toEqual({
      version: 1,
      chordId: '',
      selectedShapes: [],
      sequenceType: 'fixed',
      advanceMode: 'bpm',
      beatsPerShape: 4,
    })
  })
})
