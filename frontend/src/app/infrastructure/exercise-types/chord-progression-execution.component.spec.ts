import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { ChordProgressionExecutionComponent } from './chord-progression-execution.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

const PAYLOAD = {
  version: 1,
  mode: 'major',
  degrees: [{ degree: 1, quality: 'major' }],
  strummingPatternRef: null,
  generationMode: 'fixed',
  randomConstraints: null,
}

describe('ChordProgressionExecutionComponent', () => {
  let fixture: ComponentFixture<ChordProgressionExecutionComponent>

  function create() {
    const strummingSvc: { getById: Mock<() => Promise<StrummingPattern>> } = {
      getById: vi.fn<() => Promise<StrummingPattern>>(),
    }
    TestBed.configureTestingModule({
      imports: [ChordProgressionExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: StrummingPatternService, useValue: strummingSvc },
      ],
    })
    fixture = TestBed.createComponent(ChordProgressionExecutionComponent)
    fixture.componentRef.setInput('payload', PAYLOAD)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('emits completed(null) — not auto-evaluatable — when finishing early', async () => {
    create()
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finishEarly()

    expect(emitted).toEqual([null])
  })

  it('emits completed(null) from the rating screen', async () => {
    create()
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.emitCompleted()

    expect(emitted).toEqual([null])
  })
})
