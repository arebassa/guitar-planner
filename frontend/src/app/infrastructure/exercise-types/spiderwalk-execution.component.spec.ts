import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { SpiderwalkExecutionComponent } from './spiderwalk-execution.component'
import { SpiderwalkDrillService } from '../../application/spiderwalk-drill.service'
import type { SpiderwalkDrill } from '../../domain/spiderwalk-drill'

const DRILL: SpiderwalkDrill = {
  id: 'sw-1',
  name: 'Chromatic 1-4',
  defaultTechnique: 'free_picking',
  steps: [
    { finger: 1, fret: 1, string: 6, technique: null },
    { finger: 2, fret: 2, string: 6, technique: null },
  ],
  createdAt: '2026-07-16T00:00:00.000Z',
}

describe('SpiderwalkExecutionComponent', () => {
  let fixture: ComponentFixture<SpiderwalkExecutionComponent>
  let drillSvc: { getById: Mock<() => Promise<SpiderwalkDrill>> }

  function create(payload: Record<string, unknown>, drill: SpiderwalkDrill = DRILL) {
    drillSvc = { getById: vi.fn<() => Promise<SpiderwalkDrill>>().mockResolvedValue(drill) }
    TestBed.configureTestingModule({
      imports: [SpiderwalkExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: SpiderwalkDrillService, useValue: drillSvc },
      ],
    })
    fixture = TestBed.createComponent(SpiderwalkExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('sets drillError when the payload has no spiderwalkDrillId', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drillError()).toBe(true)
  })

  it('sets drillError when the drill service rejects', async () => {
    drillSvc = {
      getById: vi.fn<() => Promise<SpiderwalkDrill>>().mockRejectedValue(new Error('x')),
    }
    TestBed.configureTestingModule({
      imports: [SpiderwalkExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: SpiderwalkDrillService, useValue: drillSvc },
      ],
    })
    fixture = TestBed.createComponent(SpiderwalkExecutionComponent)
    fixture.componentRef.setInput('payload', { version: 1, spiderwalkDrillId: 'sw-1' })
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.drillError()).toBe(true)
  })

  it('self-loads its SpiderwalkDrill from payload.spiderwalkDrillId', async () => {
    create({ version: 1, spiderwalkDrillId: 'sw-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).toHaveBeenCalledWith('sw-1')
    expect(fixture.componentInstance.drill()).toEqual(DRILL)
    expect(fixture.componentInstance.drillError()).toBe(false)
  })

  it('emits completed(null) when finishing — not auto-evaluatable', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('start()/pause()/resume() are safe no-ops before AlphaTab has initialized', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(() => fixture.componentInstance.start()).not.toThrow()
    expect(() => fixture.componentInstance.pause()).not.toThrow()
    expect(() => fixture.componentInstance.resume()).not.toThrow()
  })

  it('isPaused() is true when nothing has started playing', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.isPaused()).toBe(true)
  })
})
