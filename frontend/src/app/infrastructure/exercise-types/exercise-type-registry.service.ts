import { Injectable } from '@angular/core'
import type { ExerciseTypePlugin, ExerciseTypeRegistry } from '../../domain/exercise-type'
import { FreeExerciseTypePlugin } from './free-exercise-type.plugin'
import { StrummingExerciseTypePlugin } from './strumming-exercise-type.plugin'
import { RepertoireExerciseTypePlugin } from './repertoire-exercise-type.plugin'
import { FretboardNotesExerciseTypePlugin } from './fretboard-notes-exercise-type.plugin'
import { FretboardSweepExerciseTypePlugin } from './fretboard-sweep-exercise-type.plugin'
import { ScalesExerciseTypePlugin } from './scales-exercise-type.plugin'
import { ChordProgressionExerciseTypePlugin } from './chord-progression-exercise-type.plugin'
import { ChordChangesExerciseTypePlugin } from './chord-changes-exercise-type.plugin'
import { DegreeChangesExerciseTypePlugin } from './degree-changes-exercise-type.plugin'
import { SightReadingExerciseTypePlugin } from './sight-reading-exercise-type.plugin'
import { GuitarProExerciseTypePlugin } from './guitar-pro-exercise-type.plugin'
import { SpiderwalkExerciseTypePlugin } from './spiderwalk-exercise-type.plugin'
import { LooperExerciseTypePlugin } from './looper-exercise-type.plugin'
import { CagedExerciseTypePlugin } from './caged-exercise-type.plugin'
import { TriadShapesExerciseTypePlugin } from './triad-shapes-exercise-type.plugin'
import { TriadChangesExerciseTypePlugin } from './triad-changes-exercise-type.plugin'

@Injectable({ providedIn: 'root' })
export class ExerciseTypeRegistryService implements ExerciseTypeRegistry {
  private readonly plugins = new Map<string, ExerciseTypePlugin>()

  constructor() {
    this.register(new FreeExerciseTypePlugin())
    this.register(new StrummingExerciseTypePlugin())
    this.register(new RepertoireExerciseTypePlugin())
    this.register(new FretboardNotesExerciseTypePlugin())
    this.register(new FretboardSweepExerciseTypePlugin())
    this.register(new ScalesExerciseTypePlugin())
    this.register(new ChordProgressionExerciseTypePlugin())
    this.register(new ChordChangesExerciseTypePlugin())
    this.register(new DegreeChangesExerciseTypePlugin())
    this.register(new SightReadingExerciseTypePlugin())
    this.register(new GuitarProExerciseTypePlugin())
    this.register(new SpiderwalkExerciseTypePlugin())
    this.register(new LooperExerciseTypePlugin())
    this.register(new CagedExerciseTypePlugin())
    this.register(new TriadShapesExerciseTypePlugin())
    this.register(new TriadChangesExerciseTypePlugin())
  }

  register(plugin: ExerciseTypePlugin): void {
    this.plugins.set(plugin.typeId, plugin)
  }

  resolve(typeId: string): ExerciseTypePlugin | undefined {
    return this.plugins.get(typeId)
  }
}
