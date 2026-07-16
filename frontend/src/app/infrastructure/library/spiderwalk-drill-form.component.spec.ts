import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { SpiderwalkDrillFormComponent } from './spiderwalk-drill-form.component'
import type { SpiderwalkDrill } from '../../domain/spiderwalk-drill'

const DRILL: SpiderwalkDrill = {
  id: 'sw-1',
  name: 'Chromatic 1-4',
  defaultTechnique: 'free_picking',
  steps: [
    { finger: 1, fret: 1, string: 6, technique: null },
    { finger: 2, fret: 2, string: 6, technique: 'hammer_on' },
  ],
  createdAt: '2026-07-16T00:00:00.000Z',
}

describe('SpiderwalkDrillFormComponent', () => {
  let fixture: ComponentFixture<SpiderwalkDrillFormComponent>

  function create(initialValue: SpiderwalkDrill | null = null) {
    TestBed.configureTestingModule({
      imports: [SpiderwalkDrillFormComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(SpiderwalkDrillFormComponent)
    if (initialValue) fixture.componentRef.setInput('initialValue', initialValue)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('starts with an empty name and no steps in create mode', () => {
    create()
    expect(fixture.componentInstance.form.controls.name.value).toBe('')
    expect(fixture.componentInstance.steps()).toEqual([])
    expect(fixture.componentInstance.defaultTechnique()).toBe('free_picking')
  })

  it('fills from initialValue in edit mode', () => {
    create(DRILL)
    expect(fixture.componentInstance.form.controls.name.value).toBe('Chromatic 1-4')
    expect(fixture.componentInstance.steps()).toEqual(DRILL.steps)
    expect(fixture.componentInstance.defaultTechnique()).toBe('free_picking')
  })

  it('addStep() on an empty list defaults to finger 1, fret 1, string 6, no technique override', () => {
    create()
    fixture.componentInstance.addStep()
    expect(fixture.componentInstance.steps()).toEqual([
      { finger: 1, fret: 1, string: 6, technique: null },
    ])
  })

  it('addStep() continues from the last step: fret+1, finger+1 (wrapping at 4), same string', () => {
    create()
    fixture.componentInstance.addStep() // finger 1, fret 1, string 6
    fixture.componentInstance.addStep() // finger 2, fret 2, string 6
    const steps = fixture.componentInstance.steps()
    expect(steps[1]).toEqual({ finger: 2, fret: 2, string: 6, technique: null })
  })

  it('addStep() wraps finger back to 1 after 4', () => {
    create()
    for (let i = 0; i < 4; i++) fixture.componentInstance.addStep()
    const steps = fixture.componentInstance.steps()
    expect(steps.map((s) => s.finger)).toEqual([1, 2, 3, 4])
    fixture.componentInstance.addStep()
    expect(fixture.componentInstance.steps()[4].finger).toBe(1)
  })

  it('duplicateStep() inserts an identical copy immediately after the given index', () => {
    create(DRILL)
    fixture.componentInstance.duplicateStep(0)
    const steps = fixture.componentInstance.steps()
    expect(steps).toHaveLength(3)
    expect(steps[0]).toEqual(DRILL.steps[0])
    expect(steps[1]).toEqual(DRILL.steps[0])
    expect(steps[2]).toEqual(DRILL.steps[1])
  })

  it('removeStep() removes exactly that step', () => {
    create(DRILL)
    fixture.componentInstance.removeStep(0)
    expect(fixture.componentInstance.steps()).toEqual([DRILL.steps[1]])
  })

  it('onStepFieldChange() updates only the targeted field on the targeted step', () => {
    create(DRILL)
    fixture.componentInstance.onStepFieldChange(0, 'fret', {
      value: 5,
      originalEvent: new Event('input'),
    })
    expect(fixture.componentInstance.steps()[0]).toEqual({
      finger: 1,
      fret: 5,
      string: 6,
      technique: null,
    })
    expect(fixture.componentInstance.steps()[1]).toEqual(DRILL.steps[1])
  })

  it('onStepTechniqueChange() sets a per-step override', () => {
    create(DRILL)
    fixture.componentInstance.onStepTechniqueChange(0, 'alternate_picking')
    expect(fixture.componentInstance.steps()[0].technique).toBe('alternate_picking')
  })

  it('onStepDropped() reorders the steps array', () => {
    create(DRILL)
    fixture.componentInstance.onStepDropped({
      previousIndex: 0,
      currentIndex: 1,
    } as never)
    expect(fixture.componentInstance.steps()).toEqual([DRILL.steps[1], DRILL.steps[0]])
  })

  it('canSave() is false with no name, even with steps', () => {
    create()
    fixture.componentInstance.addStep()
    expect(fixture.componentInstance.canSave()).toBe(false)
  })

  it('canSave() is false with a name but no steps', () => {
    create()
    fixture.componentInstance.form.controls.name.setValue('Test')
    expect(fixture.componentInstance.canSave()).toBe(false)
  })

  it('canSave() is true with both a name and at least one step', () => {
    create()
    fixture.componentInstance.form.controls.name.setValue('Test')
    fixture.componentInstance.addStep()
    expect(fixture.componentInstance.canSave()).toBe(true)
  })

  it('onSave() does nothing and does not emit when canSave() is false', () => {
    create()
    const emitted: unknown[] = []
    fixture.componentInstance.formSaved.subscribe((v) => emitted.push(v))
    fixture.componentInstance.onSave()
    expect(emitted).toEqual([])
    expect(fixture.componentInstance.isTouched()).toBe(true)
  })

  it('onSave() emits the trimmed name, technique, and steps when valid', () => {
    create()
    fixture.componentInstance.form.controls.name.setValue('  My Drill  ')
    fixture.componentInstance.setDefaultTechnique('alternate_picking')
    fixture.componentInstance.addStep()
    fixture.detectChanges()

    const emitted: unknown[] = []
    fixture.componentInstance.formSaved.subscribe((v) => emitted.push(v))
    fixture.componentInstance.onSave()

    expect(emitted).toEqual([
      {
        name: 'My Drill',
        defaultTechnique: 'alternate_picking',
        steps: [{ finger: 1, fret: 1, string: 6, technique: null }],
      },
    ])
  })

  it('readOnly disables the form and ignores mutating calls', () => {
    TestBed.configureTestingModule({
      imports: [SpiderwalkDrillFormComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(SpiderwalkDrillFormComponent)
    fixture.componentRef.setInput('initialValue', DRILL)
    fixture.componentRef.setInput('readOnly', true)
    fixture.detectChanges()

    expect(fixture.componentInstance.form.disabled).toBe(true)

    fixture.componentInstance.addStep()
    fixture.componentInstance.removeStep(0)
    fixture.componentInstance.setDefaultTechnique('hammer_on')

    expect(fixture.componentInstance.steps()).toEqual(DRILL.steps)
    expect(fixture.componentInstance.defaultTechnique()).toBe('free_picking')
  })
})
