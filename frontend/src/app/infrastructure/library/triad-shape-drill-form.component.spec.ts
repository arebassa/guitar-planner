import { TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { TriadShapeDrillFormComponent } from './triad-shape-drill-form.component'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'

const DRILL: TriadShapeDrill = {
  id: 'drill-1',
  name: 'Major triads',
  roots: ['C', 'G'],
  qualities: ['major'],
  stringSets: ['4-3-2'],
  inversions: ['root', 'first'],
  fretFrom: 0,
  fretTo: 12,
  sequenceLength: 8,
  timer: { mode: 'countdown', seconds: 20 },
  beatsPerShape: 4,
  source: 'user',
  createdAt: '2026-01-01T00:00:00Z',
}

function setup(drill: TriadShapeDrill | null = null, readOnly = false) {
  TestBed.configureTestingModule({
    imports: [TriadShapeDrillFormComponent],
    providers: [provideTranslateService({ lang: 'es' })],
  })
  const fixture = TestBed.createComponent(TriadShapeDrillFormComponent)
  fixture.componentRef.setInput('drill', drill)
  fixture.componentRef.setInput('readOnly', readOnly)
  fixture.detectChanges()
  return { comp: fixture.componentInstance, fixture }
}

describe('TriadShapeDrillFormComponent', () => {
  describe('defaults (create mode)', () => {
    it('pre-selects all roots, qualities, string sets, and inversions', () => {
      const { comp } = setup()
      expect(comp.selectedRoots().length).toBe(12)
      expect(comp.selectedQualities()).toEqual(['major', 'minor', 'diminished', 'augmented'])
      expect(comp.selectedStringSets()).toEqual(['6-5-4', '5-4-3', '4-3-2', '3-2-1'])
      expect(comp.selectedInversions()).toEqual(['root', 'first', 'second'])
    })

    it('is invalid until a name is entered (empty name blocks getValue)', () => {
      const { comp } = setup()
      expect(comp.isValid()).toBe(false)
      expect(comp.getValue()).toBeNull()
    })
  })

  describe('isValid / getValue', () => {
    it('becomes valid once name is set and every pool has at least one selection', () => {
      const { comp } = setup()
      comp.form.controls.name.setValue('My drill')
      expect(comp.isValid()).toBe(true)
      expect(comp.getValue()).not.toBeNull()
    })

    it('is invalid when fretTo does not exceed fretFrom', () => {
      const { comp } = setup()
      comp.form.controls.name.setValue('My drill')
      comp.form.controls.fretFrom.setValue(10)
      comp.form.controls.fretTo.setValue(10)
      expect(comp.isValid()).toBe(false)
    })

    it('is invalid when any pool (e.g. qualities) is emptied', () => {
      const { comp } = setup()
      comp.form.controls.name.setValue('My drill')
      for (const q of [...comp.selectedQualities()]) comp.toggleQuality(q)
      expect(comp.selectedQualities().length).toBe(0)
      expect(comp.isValid()).toBe(false)
    })

    it('getValue() builds a free timer by default', () => {
      const { comp } = setup()
      comp.form.controls.name.setValue('My drill')
      expect(comp.getValue()?.timer).toEqual({ mode: 'free' })
    })

    it('getValue() builds a countdown timer with the configured seconds', () => {
      const { comp } = setup()
      comp.form.controls.name.setValue('My drill')
      comp.setTimerMode('countdown')
      comp.form.controls.timerSeconds.setValue(45)
      expect(comp.getValue()?.timer).toEqual({ mode: 'countdown', seconds: 45 })
    })

    it('getValue() builds a metronome timer with no drill-local bpm, and includes the configured beatsPerShape (issue #523)', () => {
      const { comp } = setup()
      comp.form.controls.name.setValue('My drill')
      comp.setTimerMode('metronome')
      comp.form.controls.beatsPerShape.setValue(6)
      expect(comp.getValue()?.timer).toEqual({ mode: 'metronome' })
      expect(comp.getValue()?.beatsPerShape).toBe(6)
    })
  })

  describe('toggle methods', () => {
    it('toggleRoot adds/removes a root', () => {
      const { comp } = setup()
      comp.toggleRoot('C')
      expect(comp.selectedRoots()).not.toContain('C')
      comp.toggleRoot('C')
      expect(comp.selectedRoots()).toContain('C')
    })

    it('toggleStringSet adds/removes a string set', () => {
      const { comp } = setup()
      comp.toggleStringSet('4-3-2')
      expect(comp.selectedStringSets()).not.toContain('4-3-2')
    })

    it('toggleInversion adds/removes an inversion', () => {
      const { comp } = setup()
      comp.toggleInversion('second')
      expect(comp.selectedInversions()).not.toContain('second')
    })

    it('setAllRoots resets to all 12 chromatic notes', () => {
      const { comp } = setup()
      comp.toggleRoot('C')
      comp.toggleRoot('D')
      comp.setAllRoots()
      expect(comp.selectedRoots().length).toBe(12)
    })
  })

  describe('populateFrom (edit mode)', () => {
    it('seeds the form and signals from the input drill', () => {
      const { comp } = setup(DRILL)
      expect(comp.form.controls.name.value).toBe('Major triads')
      expect(comp.selectedRoots()).toEqual(['C', 'G'])
      expect(comp.selectedQualities()).toEqual(['major'])
      expect(comp.selectedStringSets()).toEqual(['4-3-2'])
      expect(comp.selectedInversions()).toEqual(['root', 'first'])
      expect(comp.timerMode()).toBe('countdown')
      expect(comp.form.controls.timerSeconds.value).toBe(20)
    })

    it('switching to a different drill Input resets the form to the new drill', () => {
      const { comp, fixture } = setup(DRILL)
      const otherDrill: TriadShapeDrill = { ...DRILL, id: 'drill-2', name: 'Minor triads' }
      fixture.componentRef.setInput('drill', otherDrill)
      fixture.detectChanges()
      expect(comp.form.controls.name.value).toBe('Minor triads')
    })
  })

  describe('readOnly', () => {
    it('disables the form and makes toggle methods a no-op', () => {
      const { comp } = setup(DRILL, true)
      expect(comp.form.disabled).toBe(true)

      const before = comp.selectedRoots()
      comp.toggleRoot('C')
      expect(comp.selectedRoots()).toEqual(before)

      comp.setAllRoots()
      comp.setTimerMode('metronome')
      expect(comp.timerMode()).toBe('countdown')
    })
  })
})
