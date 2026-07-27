import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { FormGroup } from '@angular/forms'
import { TranslateService } from '@ngx-translate/core'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { CategoryService } from '../../../application/category.service'
import { MetronomePresetService } from '../../../application/metronome-preset.service'
import { createBaseExerciseFormControls } from './exercise-form-base.utils'
import type { Exercise } from '../../../domain/exercise'
import type { MetronomePreset } from '../../../domain/metronome-preset'
import type { CategoryTreeNode } from '../../../domain/category'

const PRESET: MetronomePreset = {
  id: 'mp-1',
  name: 'Click básico',
  mode: 'basic',
  timeSignature: '4/4',
  beats: [],
  rampEnabled: false,
  rampMode: null,
  rampOffsetBpm: null,
  startBpm: null,
  maxBpm: null,
  rampTrigger: null,
  rampInterval: null,
  rampIncrementBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

const EXERCISE: Exercise = {
  id: 'ex-1',
  name: 'Escala mayor',
  successCriteria: null,
  difficulty: 3,
  bpm: null,
  instructions: null,
  manualPriority: null,
  maintenanceFrequency: null,
  fixedDuration: false,
  minDurationMinutes: null,
  maxDurationMinutes: null,
  targetDurationMinutes: null,
  bpmProgressionStep: null,
  favorite: false,
  archived: false,
  temporaryBlockUntil: null,
  physicalIntensity: 3,
  isWarmup: false,
  metronomePresetId: 'mp-1',
  type: 'free',
  payload: {},
  url: null,
  categories: [],
  title: null,
  artistComposer: null,
  section: null,
  pieceStatusKey: null,
  currentBpm: null,
  targetBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('ExerciseFormBaseFieldsComponent', () => {
  let mockCategorySvc: { getAll: Mock<() => Promise<CategoryTreeNode[]>> }
  let mockMetronomePresetSvc: { getAll: Mock<() => Promise<MetronomePreset[]>> }

  function setup(): ExerciseFormBaseFieldsComponent {
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoryService, useValue: mockCategorySvc },
        { provide: MetronomePresetService, useValue: mockMetronomePresetSvc },
        { provide: TranslateService, useValue: { instant: vi.fn((k: string) => k) } },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    const comp = runInInjectionContext(env, () => new ExerciseFormBaseFieldsComponent())
    comp.form = new FormGroup({ ...createBaseExerciseFormControls() })
    return comp
  }

  beforeEach(() => {
    const category: CategoryTreeNode = {
      id: 'cat-1',
      name: 'Técnica',
      type: 'exercise',
      parentId: null,
      archived: false,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      exerciseCount: 0,
      children: [],
    }
    mockCategorySvc = {
      getAll: vi.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([category]),
    }
    mockMetronomePresetSvc = {
      getAll: vi.fn<() => Promise<MetronomePreset[]>>().mockResolvedValue([PRESET]),
    }
  })

  it('loads the metronome preset list on init', async () => {
    const comp = setup()
    await comp.ngOnInit()
    expect(comp.metronomePresets()).toEqual([PRESET])
  })

  it('fills metronomePresetId from an existing exercise', async () => {
    const comp = setup()
    await comp.ngOnInit()
    comp.exerciseToFill = EXERCISE
    TestBed.flushEffects()
    expect(comp.ctrl('metronomePresetId').value).toBe('mp-1')
  })

  it('leaves metronomePresetId null when the exercise has no preset assigned', async () => {
    const comp = setup()
    await comp.ngOnInit()
    comp.exerciseToFill = { ...EXERCISE, metronomePresetId: null }
    TestBed.flushEffects()
    expect(comp.ctrl('metronomePresetId').value).toBeNull()
  })
})
