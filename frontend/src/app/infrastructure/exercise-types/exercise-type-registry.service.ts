import { Injectable } from '@angular/core'
import type { ExerciseTypePlugin, ExerciseTypeRegistry } from '../../domain/exercise-type'
import { FreeExerciseTypePlugin } from './free-exercise-type.plugin'
import { FretboardNotesExerciseTypePlugin } from './fretboard-notes-exercise-type.plugin'

@Injectable({ providedIn: 'root' })
export class ExerciseTypeRegistryService implements ExerciseTypeRegistry {
  private readonly plugins = new Map<string, ExerciseTypePlugin>()

  constructor() {
    this.register(new FreeExerciseTypePlugin())
    this.register(new FretboardNotesExerciseTypePlugin())
  }

  register(plugin: ExerciseTypePlugin): void {
    this.plugins.set(plugin.typeId, plugin)
  }

  resolve(typeId: string): ExerciseTypePlugin | undefined {
    return this.plugins.get(typeId)
  }
}
