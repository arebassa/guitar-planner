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

const COUNTDOWN_DRILL: SweepDrill = {
  ...DRILL,
  id: 'sweep-2',
  timer: { mode: 'countdown', seconds: 10 },
}

/** Timers still alive once Angular's own pending re-render has run. */
function liveTimers(): number {
  vi.advanceTimersByTime(50)
  return vi.getTimerCount()
}

describe('FretboardSweepExecutionComponent', () => {
  let fixture: ComponentFixture<FretboardSweepExecutionComponent>
  let sweepSvc: { getById: Mock<() => Promise<SweepDrill>> }

  function create(payload: Record<string, unknown>, drill: SweepDrill = DRILL) {
    sweepSvc = { getById: vi.fn<() => Promise<SweepDrill>>().mockResolvedValue(drill) }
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

  it('runs from the settings frozen in the Practice, not from the library', async () => {
    const config = { ...DRILL, name: 'Frozen', fretTo: 3 }
    create({ version: 1, sweepDrillId: 'sweep-1', config })
    await fixture.whenStable()

    expect(sweepSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drill()).toEqual(config)
  })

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

  it('emits completed(null) when finishing', async () => {
    create({ version: 1, sweepDrillId: 'sweep-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('supports pause/resume via CountdownTimerService in countdown timer mode', async () => {
    create({ version: 1, sweepDrillId: 'sweep-2' }, COUNTDOWN_DRILL)
    await fixture.whenStable()
    fixture.detectChanges()

    fixture.componentInstance.start()
    expect(fixture.componentInstance.isPaused()).toBe(false)

    fixture.componentInstance.pause()
    expect(fixture.componentInstance.isPaused()).toBe(true)

    fixture.componentInstance.resume()
    expect(fixture.componentInstance.isPaused()).toBe(false)
  })

  describe('countdown expiry', () => {
    afterEach(() => vi.useRealTimers())

    async function started() {
      create({ version: 1, sweepDrillId: 'sweep-2' }, COUNTDOWN_DRILL)
      await fixture.whenStable()
      fixture.detectChanges()
      vi.useFakeTimers()
      fixture.componentInstance.start()
      return fixture.componentInstance
    }

    it('moves on by itself when the countdown runs out, with a single timer', async () => {
      const component = await started()

      vi.advanceTimersByTime(10_000)

      expect(component.noteIndex()).toBe(1)
      expect(liveTimers()).toBe(1)
    })

    it('does not restart the countdown when asked to advance while paused', async () => {
      const component = await started()
      component.pause()

      component.advanceNote()

      expect(component.noteIndex()).toBe(0)
      expect(liveTimers()).toBe(0)
    })

    it('leaves no timer after finishing early or being destroyed', async () => {
      const component = await started()
      component.finish()
      expect(liveTimers()).toBe(0)

      component.start()
      fixture.destroy()
      expect(liveTimers()).toBe(0)
    })
  })
})
