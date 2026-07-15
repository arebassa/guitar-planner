import { reflectComponentType } from '@angular/core'
import { ExerciseTypeRegistryService } from './exercise-type-registry.service'
import { EXERCISE_TYPES } from '../../domain/exercise-type'

describe('Exercise execution components declare every generic input (issue #384)', () => {
  // practice-execution-page.component.ts's dynamic-component creation effect
  // unconditionally calls setInput('guitarProDisplay', ...) and
  // setInput('maximized', ...) on whatever executionComponent the registry
  // resolves for the current exercise type — Angular's ComponentRef.setInput
  // throws NG0303 at runtime if the target property isn't a real declared
  // @Input(), regardless of what the ExerciseExecutionComponent TypeScript
  // interface says is "optional". This checks the declaration statically
  // (no DI/instantiation needed) so it catches a missing @Input() the moment
  // a new exercise type is registered, instead of only at runtime in the app.
  const registry = new ExerciseTypeRegistryService()

  it.each(EXERCISE_TYPES)(
    '%s: executionComponent declares guitarProDisplay and maximized',
    (typeId) => {
      const plugin = registry.resolve(typeId)
      const executionComponent = plugin?.executionComponent
      expect(executionComponent).toBeDefined()

      const mirror = reflectComponentType(executionComponent!)
      expect(mirror).not.toBeNull()
      const inputNames = mirror!.inputs.map((i) => i.propName)
      expect(inputNames).toContain('guitarProDisplay')
      expect(inputNames).toContain('maximized')
    },
  )
})
