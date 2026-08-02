import { vi, type Mock } from 'vitest'
import { TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { TriadDrillFormComponent } from './triad-drill-form.component'
import { ScaleService } from '../../application/scale.service'
import type { Scale } from '../../domain/scale'
import type { TriadDrill } from '../../domain/triad-drill'

const MAJOR_SCALE: Scale = {
  id: 'scale-1',
  root: 'G',
  scaleTypeId: 'st-1',
  scaleType: {
    id: 'st-1',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  name: 'G Major',
  fingerings: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

const DRILL: TriadDrill = {
  id: 'drill-1',
  name: 'G major triads',
  scaleId: 'scale-1',
  selectedDegrees: [0, 3, 4],
  stringSets: ['4-3-2'],
  inversionMode: 'fixed',
  inversion: 'root',
  fretFrom: 0,
  fretTo: 12,
  sequenceLength: 8,
  advanceMode: 'bpm',
  beatsPerChord: 4,
  source: 'user',
  createdAt: '2026-01-01T00:00:00Z',
}

function setup(initialValue: TriadDrill | null = null, readOnly = false) {
  const scaleSvc = { getAll: vi.fn<() => Promise<Scale[]>>().mockResolvedValue([MAJOR_SCALE]) }
  TestBed.configureTestingModule({
    imports: [TriadDrillFormComponent],
    providers: [
      provideTranslateService({ lang: 'es' }),
      { provide: ScaleService, useValue: scaleSvc },
    ],
  })
  const fixture = TestBed.createComponent(TriadDrillFormComponent)
  fixture.componentRef.setInput('initialValue', initialValue)
  fixture.componentRef.setInput('readOnly', readOnly)
  fixture.detectChanges()
  return { comp: fixture.componentInstance, fixture, scaleSvc }
}

async function flush() {
  await Promise.resolve()
  await Promise.resolve()
}

describe('TriadDrillFormComponent', () => {
  describe('defaults (create mode)', () => {
    it('starts with no scale, no degrees, no string sets selected', async () => {
      const { comp } = setup()
      await flush()
      expect(comp.selectedScaleId()).toBeNull()
      expect(comp.selectedDegrees()).toEqual([])
      expect(comp.selectedStringSets()).toEqual([])
    })

    it('is invalid until name, scale, degrees, and string sets are all set', async () => {
      const { comp } = setup()
      await flush()
      expect(comp.canSave()).toBe(false)
    })
  })

  describe('onScaleChange', () => {
    it('selects all derived degrees by default when a scale is chosen', async () => {
      const { comp } = setup()
      await flush()
      comp.onScaleChange('scale-1')
      expect(comp.selectedDegrees()).toEqual([0, 1, 2, 3, 4, 5, 6])
    })

    it('clears degrees when the scale is cleared', async () => {
      const { comp } = setup()
      await flush()
      comp.onScaleChange('scale-1')
      comp.onScaleChange(null)
      expect(comp.selectedDegrees()).toEqual([])
    })
  })

  describe('canSave / isValid via toSignal(form.valueChanges) — regression for the computed()-never-reevaluates trap', () => {
    it('becomes valid once name, scale, a degree, and a string set are all set — reacting to a plain form field change alone', async () => {
      const { comp } = setup()
      await flush()
      comp.onScaleChange('scale-1')
      comp.toggleStringSet('4-3-2')
      expect(comp.canSave()).toBe(false)

      // Only a plain FormControl value changes here — no signal touched —
      // canSave() must still react (this is exactly what silently broke
      // before switching to toSignal(form.valueChanges, ...)).
      comp.form.controls.name.setValue('My progression')
      expect(comp.canSave()).toBe(true)
    })

    it('becomes invalid again when fretTo stops exceeding fretFrom, via a plain form field change', async () => {
      const { comp } = setup()
      await flush()
      comp.form.controls.name.setValue('My progression')
      comp.onScaleChange('scale-1')
      comp.toggleStringSet('4-3-2')
      comp.isTouched.set(true)
      expect(comp.canSave()).toBe(true)
      expect(comp.pendingValidations()).toEqual([])

      // Only a plain FormControl value changes here — no signal touched —
      // both canSave() and pendingValidations() must still react.
      comp.form.controls.fretFrom.setValue(10)
      comp.form.controls.fretTo.setValue(10)
      expect(comp.canSave()).toBe(false)
      expect(
        comp.pendingValidations().some((v) => v.key === 'validation.triad_drill.fret_range'),
      ).toBe(true)
    })
  })

  describe('toggleDegree', () => {
    it('adds and removes a degree, keeping at least 1 selected', async () => {
      const { comp } = setup()
      await flush()
      comp.onScaleChange('scale-1')
      comp.selectedDegrees.set([0])
      comp.toggleDegree(0)
      expect(comp.selectedDegrees()).toEqual([0]) // last one left — no-op

      comp.toggleDegree(3)
      expect(comp.selectedDegrees()).toEqual([0, 3])
      comp.toggleDegree(0)
      expect(comp.selectedDegrees()).toEqual([3])
    })
  })

  describe('selectPrimaryDegrees', () => {
    it('selects the major-quality degrees (I, IV, V) of a major scale', async () => {
      const { comp } = setup()
      await flush()
      comp.onScaleChange('scale-1')
      comp.selectPrimaryDegrees()
      expect(comp.selectedDegrees()).toEqual([0, 3, 4])
    })
  })

  describe('setInversionMode / getValue via onSave', () => {
    it('emits inversion: null when inversionMode is all_three', async () => {
      const { comp } = setup()
      await flush()
      comp.form.controls.name.setValue('P')
      comp.onScaleChange('scale-1')
      comp.toggleStringSet('4-3-2')
      comp.setInversionMode('all_three')

      let emitted: unknown = undefined
      comp.formSaved.subscribe((v) => (emitted = v))
      comp.onSave()

      expect(emitted).toMatchObject({ inversionMode: 'all_three', inversion: null })
    })

    it('emits inversion: null when inversionMode is closest', async () => {
      const { comp } = setup()
      await flush()
      comp.form.controls.name.setValue('P')
      comp.onScaleChange('scale-1')
      comp.toggleStringSet('4-3-2')
      comp.setInversionMode('closest')

      let emitted: unknown = undefined
      comp.formSaved.subscribe((v) => (emitted = v))
      comp.onSave()

      expect(emitted).toMatchObject({ inversionMode: 'closest', inversion: null })
    })

    it('emits the selected inversion when inversionMode is fixed', async () => {
      const { comp } = setup()
      await flush()
      comp.form.controls.name.setValue('P')
      comp.onScaleChange('scale-1')
      comp.toggleStringSet('4-3-2')
      comp.inversion.set('first')

      let emitted: unknown = undefined
      comp.formSaved.subscribe((v) => (emitted = v))
      comp.onSave()

      expect(emitted).toMatchObject({ inversionMode: 'fixed', inversion: 'first' })
    })
  })

  describe('populateFrom (edit mode)', () => {
    it('seeds form and signals from the input drill', async () => {
      const { comp } = setup(DRILL)
      await flush()
      expect(comp.form.controls.name.value).toBe('G major triads')
      expect(comp.selectedScaleId()).toBe('scale-1')
      expect(comp.selectedDegrees()).toEqual([0, 3, 4])
      expect(comp.selectedStringSets()).toEqual(['4-3-2'])
      expect(comp.inversionMode()).toBe('fixed')
      expect(comp.inversion()).toBe('root')
      expect(comp.advanceMode()).toBe('bpm')
      expect(comp.canSave()).toBe(true)
    })
  })

  describe('readOnly', () => {
    it('disables the form and makes toggles a no-op', async () => {
      const { comp } = setup(DRILL, true)
      await flush()
      expect(comp.form.disabled).toBe(true)

      comp.toggleStringSet('3-2-1')
      expect(comp.selectedStringSets()).toEqual(['4-3-2'])

      comp.setInversionMode('all_three')
      expect(comp.inversionMode()).toBe('fixed')
    })
  })
})
