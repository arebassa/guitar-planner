import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { ChordChangesExecutionComponent } from './chord-changes-execution.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import type { Chord } from '../../domain/chord'
import type { ChordFingering } from '../../domain/chord-fingering'

const PAYLOAD = {
  version: 1,
  chords: [{ chordId: 'c1', fingeringId: null }],
  sequenceType: 'sequential',
  generationMode: 'random',
  sequence: null,
  randomConstraints: null,
}

describe('ChordChangesExecutionComponent', () => {
  let fixture: ComponentFixture<ChordChangesExecutionComponent>

  function create() {
    const chordSvc: { search: Mock<() => Promise<Chord[]>> } = {
      search: vi.fn<() => Promise<Chord[]>>().mockResolvedValue([]),
    }
    const fingeringSvc: { getAll: Mock<() => Promise<ChordFingering[]>> } = {
      getAll: vi.fn<() => Promise<ChordFingering[]>>().mockResolvedValue([]),
    }
    TestBed.configureTestingModule({
      imports: [ChordChangesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: ChordService, useValue: chordSvc },
        { provide: ChordFingeringService, useValue: fingeringSvc },
      ],
    })
    fixture = TestBed.createComponent(ChordChangesExecutionComponent)
    fixture.componentRef.setInput('payload', PAYLOAD)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('emits completed(null) — not auto-evaluatable — when finishing', async () => {
    create()
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('supports pause/resume via the shared BeatCursorService', async () => {
    create()
    await fixture.whenStable()
    fixture.detectChanges()

    fixture.componentInstance.startExecution()
    expect(fixture.componentInstance.isPaused()).toBe(false)

    fixture.componentInstance.pause()
    expect(fixture.componentInstance.isPaused()).toBe(true)

    fixture.componentInstance.resume()
    expect(fixture.componentInstance.isPaused()).toBe(false)
  })
})
