import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { SightReadingExecutionComponent } from './sight-reading-execution.component'
import { ScaleService } from '../../application/scale.service'
import type { Scale } from '../../domain/scale'

const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'type-1',
  scaleType: {
    id: 'type-1',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-07-05T00:00:00.000Z',
    updatedAt: '2026-07-05T00:00:00.000Z',
  },
  name: 'C Major',
  fingerings: [],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const PAYLOAD = {
  version: 1,
  scaleId: 'scale-1',
  scaleFingerId: '',
  timeSignature: '4/4',
  barCount: 8,
  noteFigures: { half: false, quarter: true, eighth: true, sixteenth: false },
  includeRests: false,
  melodicContour: 'mixed',
  noteRanges: [{ from: 'C4', to: 'C5' }],
  showPreparationScreen: true,
}

describe('SightReadingExecutionComponent', () => {
  let fixture: ComponentFixture<SightReadingExecutionComponent>
  let scaleSvc: { getById: Mock<() => Promise<Scale>> }

  function create(payload: Record<string, unknown>) {
    scaleSvc = { getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE) }
    TestBed.configureTestingModule({
      imports: [SightReadingExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: ScaleService, useValue: scaleSvc },
      ],
    })
    fixture = TestBed.createComponent(SightReadingExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('self-loads its Scale from payload.scaleId', async () => {
    create(PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(scaleSvc.getById).toHaveBeenCalledWith('scale-1')
    expect(fixture.componentInstance.scale()).toEqual(SCALE)
    expect(fixture.componentInstance.scaleError()).toBe(false)
  })

  it('sets scaleError when the payload has no scaleId', async () => {
    create({ ...PAYLOAD, scaleId: '' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(scaleSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.scaleError()).toBe(true)
  })

  it('emits completed(null) when finishing', async () => {
    create(PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('supports pause/resume via NoteSequencePlayerService', async () => {
    create(PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    fixture.componentInstance.start()
    expect(fixture.componentInstance.isPaused()).toBe(false)

    fixture.componentInstance.pause()
    expect(fixture.componentInstance.isPaused()).toBe(true)

    fixture.componentInstance.resume()
    expect(fixture.componentInstance.isPaused()).toBe(false)
  })

  it('defaults maximized to false (issue #377)', async () => {
    create(PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.maximized).toBe(false)
  })
})
