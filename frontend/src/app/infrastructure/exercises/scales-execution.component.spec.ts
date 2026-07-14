import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { ScalesExecutionComponent } from './scales-execution.component'
import { ScaleService } from '../../application/scale.service'
import type { Scale } from '../../domain/scale'

const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'type-1',
  scaleType: {
    id: 'type-1',
    name: 'Mayor',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '',
    updatedAt: '',
  },
  name: 'C Mayor',
  fingerings: [
    {
      id: 'fingering-1',
      scaleId: 'scale-1',
      label: 'Posición 1',
      order: 1,
      startFret: 0,
      fretSpan: 4,
      positions: [],
      createdAt: '2026-07-05T00:00:00.000Z',
      updatedAt: '2026-07-05T00:00:00.000Z',
    },
  ],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

describe('ScalesExecutionComponent', () => {
  let fixture: ComponentFixture<ScalesExecutionComponent>
  let scaleSvc: { getById: Mock<() => Promise<Scale>> }

  function create(payload: Record<string, unknown>) {
    scaleSvc = { getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE) }
    TestBed.configureTestingModule({
      imports: [ScalesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: ScaleService, useValue: scaleSvc },
      ],
    })
    fixture = TestBed.createComponent(ScalesExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  it('loads the scale from payload.scaleId (already self-sufficient)', async () => {
    create({ version: 1, scaleId: 'scale-1', displayMode: 'note', direction: 'both' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(scaleSvc.getById).toHaveBeenCalledWith('scale-1')
    expect(fixture.componentInstance.scale()).toEqual(SCALE)
    expect(fixture.componentInstance.error()).toBe(false)
  })

  it('sets error when the payload has no scaleId', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(scaleSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.error()).toBe(true)
  })

  it('emits completed(null) — not auto-evaluatable — when finish() is called', async () => {
    create({ version: 1, scaleId: 'scale-1', displayMode: 'note', direction: 'both' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  describe('Maximized Fretboard Sizing (issue #375)', () => {
    class MockResizeObserver {
      static instances: MockResizeObserver[] = []
      constructor(private readonly cb: ResizeObserverCallback) {
        MockResizeObserver.instances.push(this)
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
      trigger(width: number): void {
        this.cb(
          [{ contentRect: { width } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        )
      }
    }

    let originalResizeObserver: typeof ResizeObserver
    let wrapper: HTMLDivElement

    beforeEach(() => {
      originalResizeObserver = globalThis.ResizeObserver
      MockResizeObserver.instances = []
      globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver
      wrapper = document.createElement('div')
      document.body.appendChild(wrapper)
    })

    afterEach(() => {
      globalThis.ResizeObserver = originalResizeObserver
      wrapper.remove()
    })

    it('forwards [maximized] all the way to the rendered fretboard SVG, growing it when there is room', async () => {
      create({ version: 1, scaleId: 'scale-1', displayMode: 'note', direction: 'both' })
      wrapper.appendChild(fixture.nativeElement)
      fixture.componentRef.setInput('maximized', true)
      await fixture.whenStable()
      fixture.detectChanges()

      const svg = fixture.nativeElement.querySelector('svg') as SVGSVGElement
      const unmaximizedWidth = Number(svg.getAttribute('width'))

      const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1]
      observer.trigger(unmaximizedWidth * 3)
      fixture.detectChanges()

      const maximizedWidth = Number(svg.getAttribute('width'))
      expect(maximizedWidth).toBeGreaterThan(unmaximizedWidth)
    })
  })
})
