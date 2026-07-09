import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { FretboardSweepExecutionComponent } from './fretboard-sweep-execution.component'
import { SweepDrillService } from '../../application/sweep-drill.service'
import type { SweepDrill } from '../../domain/sweep-drill'

const DRILL: SweepDrill = {
  id: 'sweep-1',
  name: 'Sweep test',
  allowedNotes: ['C', 'D', 'E'],
  strings: [1, 2, 3],
  fretFrom: 0,
  fretTo: 5,
  timer: { mode: 'free' },
  noteCount: 3,
  createdAt: '2026-07-05T00:00:00.000Z',
}

describe('FretboardSweepExecutionComponent', () => {
  let fixture: ComponentFixture<FretboardSweepExecutionComponent>
  let sweepSvc: { getById: Mock<() => Promise<SweepDrill>> }

  function create(payload: Record<string, unknown>) {
    sweepSvc = { getById: vi.fn<() => Promise<SweepDrill>>().mockResolvedValue(DRILL) }
    TestBed.configureTestingModule({
      imports: [FretboardSweepExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: SweepDrillService, useValue: sweepSvc },
      ],
    })
    fixture = TestBed.createComponent(FretboardSweepExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('self-loads its SweepDrill from payload.sweepDrillId', async () => {
    create({ version: 1, sweepDrillId: 'sweep-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(sweepSvc.getById).toHaveBeenCalledWith('sweep-1')
    expect(fixture.componentInstance.drill()).toEqual(DRILL)
    expect(fixture.componentInstance.drillError()).toBe(false)
  })

  it('sets drillError when the payload has no sweepDrillId', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(sweepSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drillError()).toBe(true)
  })

  it('emits completed(null) when finishing early', async () => {
    create({ version: 1, sweepDrillId: 'sweep-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finishEarly()

    expect(emitted).toEqual([null])
  })

  it('emits completed(null) from the rating screen', async () => {
    create({ version: 1, sweepDrillId: 'sweep-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.emitCompleted()

    expect(emitted).toEqual([null])
  })
})
