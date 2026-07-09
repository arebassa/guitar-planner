import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { DegreeChangesExecutionComponent } from './degree-changes-execution.component'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { DegreesDrill } from '../../domain/degrees-drill'
import type { Scale } from '../../domain/scale'

const DRILL: DegreesDrill = {
  id: 'drill-1',
  name: 'Major degrees',
  scaleId: 'scale-1',
  selectedDegrees: [0, 1, 2],
  sequenceLength: 4,
  advanceMode: 'manual',
  beatsPerChord: 4,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'major',
  scaleType: {
    id: 'major',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  name: 'C Major',
  fingerings: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('DegreeChangesExecutionComponent', () => {
  let fixture: ComponentFixture<DegreeChangesExecutionComponent>
  let drillSvc: { getById: Mock<() => Promise<DegreesDrill>> }

  function create(payload: Record<string, unknown>) {
    drillSvc = { getById: vi.fn<() => Promise<DegreesDrill>>().mockResolvedValue(DRILL) }
    const scaleSvc: { getById: Mock<() => Promise<Scale>> } = {
      getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE),
    }
    TestBed.configureTestingModule({
      imports: [DegreeChangesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: DegreesDrillService, useValue: drillSvc },
        { provide: ScaleService, useValue: scaleSvc },
      ],
    })
    fixture = TestBed.createComponent(DegreeChangesExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('self-loads its DegreesDrill from payload.degreesDrillId', async () => {
    create({ version: 1, degreesDrillId: 'drill-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).toHaveBeenCalledWith('drill-1')
    expect(fixture.componentInstance.drill()).toEqual(DRILL)
    expect(fixture.componentInstance.drillError()).toBe(false)
  })

  it('sets drillError when the payload has no degreesDrillId', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drillError()).toBe(true)
  })

  it('emits completed(null) when finishing early', async () => {
    create({ version: 1, degreesDrillId: 'drill-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finishEarly()

    expect(emitted).toEqual([null])
  })

  it('emits completed(null) from the rating screen', async () => {
    create({ version: 1, degreesDrillId: 'drill-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.emitCompleted()

    expect(emitted).toEqual([null])
  })
})
