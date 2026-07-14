import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { StrummingExecutionComponent } from './strumming-execution.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

const PATTERN: StrummingPattern = {
  id: 'sp-1',
  name: 'Basic down-up',
  timeSignature: '4/4',
  subdivision: 'eighth',
  bars: 1,
  generationMode: 'fixed',
  pattern: [],
  randomConstraints: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

describe('StrummingExecutionComponent', () => {
  let fixture: ComponentFixture<StrummingExecutionComponent>
  let strummingSvc: { getById: Mock<() => Promise<StrummingPattern>> }

  function create(payload: Record<string, unknown>) {
    strummingSvc = { getById: vi.fn<() => Promise<StrummingPattern>>().mockResolvedValue(PATTERN) }
    TestBed.configureTestingModule({
      imports: [StrummingExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: StrummingPatternService, useValue: strummingSvc },
      ],
    })
    fixture = TestBed.createComponent(StrummingExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  it('loads a v2 payload (library reference) via StrummingPatternService', async () => {
    create({ version: 2, strummingPatternId: 'sp-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(strummingSvc.getById).toHaveBeenCalledWith('sp-1')
    expect(fixture.componentInstance.strummingPattern()).toEqual(PATTERN)
  })

  it('adapts a v1 embedded payload without calling the service', async () => {
    create({
      timeSignature: '3/4',
      subdivision: 'sixteenth',
      bars: 2,
      pattern: [{ beat: 1, stroke: 'down' }],
    })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(strummingSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.strummingPattern()).toMatchObject({
      timeSignature: '3/4',
      subdivision: 'sixteenth',
      bars: 2,
    })
  })

  it('sets loadError when the payload matches neither v1 nor v2', async () => {
    create({ version: 3 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.loadError()).toBe(true)
  })

  it('emits completed(null) — not auto-evaluatable — when finish() is called', () => {
    create({ version: 2, strummingPatternId: 'sp-1' })
    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('defaults maximized to false (issue #377)', () => {
    create({ version: 2, strummingPatternId: 'sp-1' })

    expect(fixture.componentInstance.maximized).toBe(false)
  })
})
