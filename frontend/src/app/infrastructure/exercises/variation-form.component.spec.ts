import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { TranslateService } from '@ngx-translate/core'
import { VariationFormComponent } from './variation-form.component'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import type { CreateVariationInput, Variation } from '../../domain/variation'
import type { MetronomePreset } from '../../domain/metronome-preset'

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

const VAR: Variation = {
  id: 'var-1',
  exerciseId: 'ex-1',
  name: 'Slow version',
  description: null,
  difficulty: null,
  bpm: null,
  key: null,
  pattern: null,
  fingering: null,
  state: 'accepted',
  notes: null,
  payload: {},
  archived: false,
  metronomePresetId: 'mp-1',
  resolvedDifficulty: 3,
  resolvedBpm: null,
  resolvedMetronomePresetId: 'mp-1',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('VariationFormComponent', () => {
  let mockMetronomePresetSvc: { getAll: Mock<() => Promise<MetronomePreset[]>> }

  function setup(): VariationFormComponent {
    TestBed.configureTestingModule({
      providers: [
        { provide: MetronomePresetService, useValue: mockMetronomePresetSvc },
        { provide: TranslateService, useValue: { instant: vi.fn((k: string) => k) } },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new VariationFormComponent())
  }

  beforeEach(() => {
    mockMetronomePresetSvc = {
      getAll: vi.fn<() => Promise<MetronomePreset[]>>().mockResolvedValue([PRESET]),
    }
  })

  it('loads the metronome preset list on init', async () => {
    const comp = setup()
    await comp.ngOnInit()
    expect(comp.metronomePresets()).toEqual([PRESET])
  })

  it('prefills metronomePresetId when editing an existing variation', async () => {
    const comp = setup()
    comp.variationToEdit = VAR
    await comp.ngOnInit()
    expect(comp.metronomePresetId).toBe('mp-1')
  })

  it('leaves metronomePresetId null in create mode', async () => {
    const comp = setup()
    await comp.ngOnInit()
    expect(comp.metronomePresetId).toBeNull()
  })

  it('emits the selected metronomePresetId on submit', async () => {
    const comp = setup()
    await comp.ngOnInit()
    comp.name = 'New variation'
    comp.metronomePresetId = 'mp-1'

    let emitted: CreateVariationInput | undefined
    comp.saved.subscribe((v) => (emitted = v))
    comp.submit()

    expect(emitted?.metronomePresetId).toBe('mp-1')
  })

  it('resets metronomePresetId to null after a create-mode submit', async () => {
    const comp = setup()
    await comp.ngOnInit()
    comp.name = 'New variation'
    comp.metronomePresetId = 'mp-1'
    comp.submit()

    expect(comp.metronomePresetId).toBeNull()
  })
})
