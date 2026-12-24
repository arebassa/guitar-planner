import type { ExerciseTypeDescriptor } from '../domain/ports/exercise-type.port.js'
import { describe, it, expect } from 'vitest'
import { ExerciseTypeRegistryAdapter } from '../infrastructure/adapters/exercise-type/exercise-type-registry.adapter.js'
import { FreeExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/free-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('FreeExerciseTypePlugin', () => {
  const plugin = new FreeExerciseTypePlugin()

  it('has the correct typeId constant', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.FREE)
    expect(plugin.typeId).toBe('free')
  })

  it('returns default payload with version 1', () => {
    expect(plugin.defaultPayload()).toEqual({ version: 1 })
  })

  it('validates any payload without throwing', () => {
    expect(() => plugin.validatePayload({})).not.toThrow()
    expect(() => plugin.validatePayload({ version: 1, extra: 'field' })).not.toThrow()
    expect(() => plugin.validatePayload(null)).not.toThrow()
  })
})

describe('ExerciseTypeRegistryAdapter', () => {
  it('resolves a registered plugin', () => {
    const registry = new ExerciseTypeRegistryAdapter()
    registry.register(new FreeExerciseTypePlugin())
    const plugin = registry.resolve('free')
    expect(plugin.typeId).toBe('free')
  })

  it('throws with status 422 for unknown type', () => {
    const registry = new ExerciseTypeRegistryAdapter()
    expect(() => registry.resolve('unknown')).toThrow('Unknown exercise type: "unknown"')
    try {
      registry.resolve('unknown')
    } catch (err) {
      expect((err as { status?: number }).status).toBe(422)
    }
  })

  it('can register multiple plugins', () => {
    const registry = new ExerciseTypeRegistryAdapter()
    const fakePlugin = {
      typeId: 'test',
      validatePayload: () => {},
      defaultPayload: () => ({}),
      describe: () => ({}) as ExerciseTypeDescriptor,
    }
    registry.register(new FreeExerciseTypePlugin())
    registry.register(fakePlugin)
    expect(registry.resolve('free').typeId).toBe('free')
    expect(registry.resolve('test').typeId).toBe('test')
  })
})
