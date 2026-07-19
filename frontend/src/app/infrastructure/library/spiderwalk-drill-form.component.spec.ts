import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { SpiderwalkDrillFormComponent } from './spiderwalk-drill-form.component'
import type { SpiderwalkDrill } from '../../domain/spiderwalk-drill'

const DRILL: SpiderwalkDrill = {
  id: 'sw-1',
  name: 'Chromatic 1-4',
  steps: [
    { finger: 1, fret: 1, string: 6, technique: 'free_picking' },
    { finger: 2, fret: 2, string: 6, technique: 'hammer_on' },
    { finger: 3, fret: 3, string: 5, technique: 'pull_off' },
  ],
  createdAt: '2026-07-16T00:00:00.000Z',
}

function fakeEvent(): Event {
  return { stopPropagation: () => {} } as unknown as Event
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
    expect(fixture.componentInstance.selectedStepIndex()).toBeNull()
  })

  it('fills from initialValue in edit mode and auto-selects the first step', () => {
    create(DRILL)
    expect(fixture.componentInstance.form.controls.name.value).toBe('Chromatic 1-4')
    expect(fixture.componentInstance.steps()).toEqual(DRILL.steps)
    expect(fixture.componentInstance.selectedStepIndex()).toBe(0)
    expect(fixture.componentInstance.selectedStep()).toEqual(DRILL.steps[0])
  })

  it('addStep() on an empty list defaults to finger 1, fret 1, string 6, free_picking technique', () => {
    create()
    fixture.componentInstance.addStep()
    expect(fixture.componentInstance.steps()).toEqual([
      { finger: 1, fret: 1, string: 6, technique: 'free_picking' },
    ])
  })

  it('addStep() continues from the last step: fret+1, finger+1 (wrapping at 4), same string and technique', () => {
    create()
    fixture.componentInstance.addStep() // finger 1, fret 1, string 6, free_picking
    fixture.componentInstance.addStep() // finger 2, fret 2, string 6, free_picking
    const steps = fixture.componentInstance.steps()
    expect(steps[1]).toEqual({ finger: 2, fret: 2, string: 6, technique: 'free_picking' })
  })

  it('addStep() wraps finger back to 1 after 4', () => {
    create()
    for (let i = 0; i < 4; i++) fixture.componentInstance.addStep()
    const steps = fixture.componentInstance.steps()
    expect(steps.map((s) => s.finger)).toEqual([1, 2, 3, 4])
    fixture.componentInstance.addStep()
    expect(fixture.componentInstance.steps()[4].finger).toBe(1)
  })

  it('addStep() auto-selects the newly added step', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(0)
    fixture.componentInstance.addStep()
    expect(fixture.componentInstance.selectedStepIndex()).toBe(3)
  })

  it('selectStep() selects the given index', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(2)
    expect(fixture.componentInstance.selectedStepIndex()).toBe(2)
  })

  it('selectStep() re-selecting the already-selected step is a no-op', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(1)
    fixture.componentInstance.selectStep(1)
    expect(fixture.componentInstance.selectedStepIndex()).toBe(1)
  })

  it('removeStep() removes exactly that step', () => {
    create(DRILL)
    fixture.componentInstance.removeStep(0, fakeEvent())
    expect(fixture.componentInstance.steps()).toEqual([DRILL.steps[1], DRILL.steps[2]])
  })

  it('removeStep() on the selected step selects the step that now occupies its index', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(1)
    fixture.componentInstance.removeStep(1, fakeEvent())
    expect(fixture.componentInstance.selectedStepIndex()).toBe(1)
    expect(fixture.componentInstance.selectedStep()).toEqual(DRILL.steps[2])
  })

  it('removeStep() on the selected LAST step selects the new last step', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(2)
    fixture.componentInstance.removeStep(2, fakeEvent())
    expect(fixture.componentInstance.selectedStepIndex()).toBe(1)
    expect(fixture.componentInstance.selectedStep()).toEqual(DRILL.steps[1])
  })

  it('removeStep() on the only remaining step clears the selection', () => {
    create()
    fixture.componentInstance.addStep()
    fixture.componentInstance.removeStep(0, fakeEvent())
    expect(fixture.componentInstance.selectedStepIndex()).toBeNull()
    expect(fixture.componentInstance.selectedStep()).toBeNull()
  })

  it('removeStep() on a different, earlier step shifts the selection index down to keep pointing at the same step', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(2)
    fixture.componentInstance.removeStep(0, fakeEvent())
    expect(fixture.componentInstance.selectedStepIndex()).toBe(1)
    expect(fixture.componentInstance.selectedStep()).toEqual(DRILL.steps[2])
  })

  it('onSelectedStepFieldChange() updates only the targeted field on the selected step', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(0)
    fixture.componentInstance.onSelectedStepFieldChange('fret', {
      value: 5,
      originalEvent: new Event('input'),
    })
    expect(fixture.componentInstance.steps()[0]).toEqual({
      finger: 1,
      fret: 5,
      string: 6,
      technique: 'free_picking',
    })
    expect(fixture.componentInstance.steps()[1]).toEqual(DRILL.steps[1])
  })

  it('onSelectedStepTechniqueChange() sets the technique on the selected step', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(0)
    fixture.componentInstance.onSelectedStepTechniqueChange('alternate_picking')
    expect(fixture.componentInstance.steps()[0].technique).toBe('alternate_picking')
  })

  it('onStepDropped() reorders the steps array', () => {
    create(DRILL)
    fixture.componentInstance.onStepDropped({
      previousIndex: 0,
      currentIndex: 1,
    } as never)
    expect(fixture.componentInstance.steps()).toEqual([
      DRILL.steps[1],
      DRILL.steps[0],
      DRILL.steps[2],
    ])
  })

  it('onStepDropped() keeps the detail panel showing the same step even though its index changed', () => {
    create(DRILL)
    fixture.componentInstance.selectStep(0) // DRILL.steps[0]
    fixture.componentInstance.onStepDropped({
      previousIndex: 0,
      currentIndex: 2,
    } as never)
    expect(fixture.componentInstance.selectedStep()).toEqual(DRILL.steps[0])
    expect(fixture.componentInstance.selectedStepIndex()).toBe(2)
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

  it('onSave() emits the trimmed name and steps when valid', () => {
    create()
    fixture.componentInstance.form.controls.name.setValue('  My Drill  ')
    fixture.componentInstance.addStep()
    fixture.detectChanges()

    const emitted: unknown[] = []
    fixture.componentInstance.formSaved.subscribe((v) => emitted.push(v))
    fixture.componentInstance.onSave()

    expect(emitted).toEqual([
      {
        name: 'My Drill',
        steps: [{ finger: 1, fret: 1, string: 6, technique: 'free_picking' }],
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
    fixture.componentInstance.removeStep(0, fakeEvent())

    expect(fixture.componentInstance.steps()).toEqual(DRILL.steps)
  })

  it('readOnly still allows selecting a step (view-only chip + panel mechanism)', () => {
    TestBed.configureTestingModule({
      imports: [SpiderwalkDrillFormComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(SpiderwalkDrillFormComponent)
    fixture.componentRef.setInput('initialValue', DRILL)
    fixture.componentRef.setInput('readOnly', true)
    fixture.detectChanges()

    fixture.componentInstance.selectStep(2)
    expect(fixture.componentInstance.selectedStepIndex()).toBe(2)
  })
})
