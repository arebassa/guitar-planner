import { CagedExerciseTypePlugin } from './caged-exercise-type.plugin'

describe('CagedExerciseTypePlugin', () => {
  const plugin = new CagedExerciseTypePlugin()

  it('has the correct typeId', () => {
    expect(plugin.typeId).toBe('caged')
  })

  it('has no execution/screen/pdf component yet (deferred follow-up work, ADR-0054)', () => {
    expect(plugin.executionComponent).toBeUndefined()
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
