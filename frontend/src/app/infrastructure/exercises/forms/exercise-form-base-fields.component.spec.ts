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
  instructionsGateRecommended: false,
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

  describe('Instructions Gate (ADR-0068, issue #498)', () => {
    it('hasInstructions is false when the instructions control is empty', async () => {
      const comp = setup()
      await comp.ngOnInit()
      expect(comp.hasInstructions()).toBe(false)
    })

    it('hasInstructions is false for the Quill empty-editor placeholder', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.ctrl('instructions').setValue('<p><br></p>')
      expect(comp.hasInstructions()).toBe(false)
    })

    // Regression guard: a real browser showed PrimeNG's p-editor can settle
    // on `<p></p>` (no `<br>`) after clearing already-populated content,
    // which the exact-match `<p><br></p>` idiom used elsewhere in the
    // codebase misses — verified live via Playwright before this test was
    // written (see git history / issue #498).
    it('hasInstructions is false for a <p></p> with no <br> (no exact-match assumption)', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.ctrl('instructions').setValue('<p></p>')
      expect(comp.hasInstructions()).toBe(false)
    })

    it('hasInstructions becomes true once real instructions are typed', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.ctrl('instructions').setValue('<p>Configura el capo en el traste 3.</p>')
      expect(comp.hasInstructions()).toBe(true)
    })

    it('fills instructionsGateRecommended from an existing exercise', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.exerciseToFill = {
        ...EXERCISE,
        instructions: '<p>Instrucciones.</p>',
        instructionsGateRecommended: true,
      }
      TestBed.flushEffects()
      expect(comp.ctrl('instructionsGateRecommended').value).toBe(true)
    })

    describe('onInstructionsGateToggleRowClick', () => {
      it('toggles the flag when the click is outside the switch itself and instructions exist', async () => {
        const comp = setup()
        await comp.ngOnInit()
        comp.ctrl('instructions').setValue('<p>Instrucciones.</p>')

        const event = { target: document.createElement('span') } as unknown as MouseEvent
        comp.onInstructionsGateToggleRowClick(event)

        expect(comp.ctrl('instructionsGateRecommended').value).toBe(true)
      })

      it('does nothing when the click landed on the switch itself (avoids double-toggle)', async () => {
        const comp = setup()
        await comp.ngOnInit()
        comp.ctrl('instructions').setValue('<p>Instrucciones.</p>')

        const switchEl = document.createElement('p-toggleswitch')
        const inner = document.createElement('span')
        switchEl.appendChild(inner)
        const event = { target: inner } as unknown as MouseEvent

        comp.onInstructionsGateToggleRowClick(event)

        expect(comp.ctrl('instructionsGateRecommended').value).toBe(false)
      })

      it('does nothing when instructions are empty, even though the switch renders disabled', async () => {
        const comp = setup()
        await comp.ngOnInit()

        const event = { target: document.createElement('span') } as unknown as MouseEvent
        comp.onInstructionsGateToggleRowClick(event)

        expect(comp.ctrl('instructionsGateRecommended').value).toBe(false)
      })
    })

    describe('auto-reset effect', () => {
      it('forces instructionsGateRecommended back to false the instant instructions is cleared', async () => {
        const comp = setup()
        await comp.ngOnInit()
        comp.ctrl('instructions').setValue('<p>Instrucciones.</p>')
        comp.ctrl('instructionsGateRecommended').setValue(true)
        TestBed.flushEffects()
        expect(comp.ctrl('instructionsGateRecommended').value).toBe(true)

        comp.ctrl('instructions').setValue(null)
        TestBed.flushEffects()

        expect(comp.ctrl('instructionsGateRecommended').value).toBe(false)
      })

      it('forces instructionsGateRecommended back to false when instructions is cleared to the Quill empty placeholder', async () => {
        const comp = setup()
        await comp.ngOnInit()
        comp.ctrl('instructions').setValue('<p>Instrucciones.</p>')
        comp.ctrl('instructionsGateRecommended').setValue(true)
        TestBed.flushEffects()

        comp.ctrl('instructions').setValue('<p><br></p>')
        TestBed.flushEffects()

        expect(comp.ctrl('instructionsGateRecommended').value).toBe(false)
      })
    })
  })
})
