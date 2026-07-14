import { ComponentFixture, TestBed } from '@angular/core/testing'
import { CriterionProgressRingComponent } from './criterion-progress-ring.component'
import { PRACTICE_EXECUTION_RING_CIRCUMFERENCE } from '../practices/practice-execution-orchestrator'

describe('CriterionProgressRingComponent', () => {
  let fixture: ComponentFixture<CriterionProgressRingComponent>

  function create(current: number, goal: number, reached = false) {
    fixture = TestBed.createComponent(CriterionProgressRingComponent)
    fixture.componentRef.setInput('current', current)
    fixture.componentRef.setInput('goal', goal)
    fixture.componentRef.setInput('reached', reached)
    fixture.detectChanges()
    return fixture.componentInstance
  }

  it('renders the current/goal text inside the ring', () => {
    create(2, 8)
    const text = fixture.nativeElement.textContent as string
    expect(text).toContain('2')
    expect(text).toContain('8')
  })

  it('has a full (zero) dash offset at 0 progress', () => {
    const comp = create(0, 8)
    expect(comp.dashOffset()).toBe(PRACTICE_EXECUTION_RING_CIRCUMFERENCE)
  })

  it('has a zero dash offset at 100% progress (fully filled ring)', () => {
    const comp = create(8, 8)
    expect(comp.dashOffset()).toBe(0)
  })

  it('computes a partial dash offset proportionally', () => {
    const comp = create(4, 8)
    expect(comp.dashOffset()).toBeCloseTo(PRACTICE_EXECUTION_RING_CIRCUMFERENCE * 0.5, 5)
  })

  it('never exceeds 100% even if current overshoots goal', () => {
    const comp = create(12, 8)
    expect(comp.dashOffset()).toBe(0)
  })

  it('does not divide by zero when goal is 0', () => {
    const comp = create(0, 0)
    expect(comp.dashOffset()).toBe(PRACTICE_EXECUTION_RING_CIRCUMFERENCE)
  })

  it('applies the reached modifier class only when reached is true', () => {
    create(8, 8, true)
    expect(fixture.nativeElement.querySelector('.criterion-ring--reached')).toBeTruthy()

    create(4, 8, false)
    expect(fixture.nativeElement.querySelector('.criterion-ring--reached')).toBeFalsy()
  })

  it('applies the compact modifier class only when size is compact', () => {
    fixture = TestBed.createComponent(CriterionProgressRingComponent)
    fixture.componentRef.setInput('current', 2)
    fixture.componentRef.setInput('goal', 8)
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.criterion-ring--compact')).toBeFalsy()

    fixture.componentRef.setInput('size', 'compact')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.criterion-ring--compact')).toBeTruthy()
  })
})
