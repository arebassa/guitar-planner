import { SimpleChange } from '@angular/core'
import { DurationStepperInputComponent } from './duration-stepper-input.component'

describe('DurationStepperInputComponent', () => {
  let comp: DurationStepperInputComponent
  let emitted: number[]

  beforeEach(() => {
    comp = new DurationStepperInputComponent()
    emitted = []
    comp.secondsChange.subscribe((seconds) => emitted.push(seconds))
  })

  it('formats duration as MM:SS', () => {
    expect(comp.format(150)).toBe('02:30')
  })

  it('parses MM:SS into seconds', () => {
    expect(comp.parse('02:30')).toBe(150)
  })

  it('rejects seconds outside clock range', () => {
    expect(comp.parse('02:75')).toBeNull()
  })

  it('emits seconds while preserving the typed text', () => {
    comp.onTextChange('03:00')

    expect(emitted).toEqual([180])
    expect(comp.text).toBe('03:00')
  })

  it('does not overwrite text from external value changes while editing', () => {
    comp.seconds = 120
    comp.ngOnChanges({ seconds: new SimpleChange(null, 120, true) })
    comp.editing = true
    comp.onTextChange('0:00')

    comp.seconds = 1
    comp.ngOnChanges({ seconds: new SimpleChange(120, 1, false) })

    expect(comp.text).toBe('0:00')
  })

  it('normalizes text on blur', () => {
    comp.onTextChange('3:00')
    comp.seconds = 180

    comp.onBlur()

    expect(comp.text).toBe('03:00')
  })

  it('increments from 02:59 to 03:00', () => {
    comp.seconds = 179

    comp.step(1)

    expect(emitted).toEqual([180])
    expect(comp.text).toBe('03:00')
  })

  it('defaults min to 1, clamping 0:00 up to 0:01 (unchanged existing behavior)', () => {
    expect(comp.parse('00:00')).toBe(1)

    comp.seconds = 0
    comp.step(-5)
    expect(emitted).toEqual([1])
  })

  it('allows 0:00 when min is explicitly set to 0', () => {
    comp.min = 0

    expect(comp.parse('00:00')).toBe(0)

    comp.seconds = 3
    comp.step(-5)
    expect(emitted).toEqual([0])
  })
})
