import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryChordProgressionsPageComponent } from './library-chord-progressions-page.component'
import {
  ChordProgressionService,
  type DeleteChordProgressionResult,
} from '../../application/chord-progression.service'
import { ChordService } from '../../application/chord.service'
import type { ChordProgression } from '../../domain/chord-progression'
import type { Chord } from '../../domain/chord'

const PROGRESSION: ChordProgression = {
  id: 'cp-1',
  name: 'I-IV-V',
  chords: [
    { chordId: 'c1', fingeringId: null },
    { chordId: 'c2', fingeringId: null },
  ],
  key: 'C',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

const CHORD: Chord = {
  id: 'c1',
  name: 'C',
  root: 'C',
  quality: 'major',
  difficulty: 1,
  tags: [],
  fingeringsCount: 0,
  cagedShapesCovered: [],
}

describe('LibraryChordProgressionsPageComponent', () => {
  let comp: LibraryChordProgressionsPageComponent
  let mockProgressionSvc: {
    getAll: Mock<() => Promise<ChordProgression[]>>
    delete: Mock<() => Promise<DeleteChordProgressionResult>>
  }
  let mockChordSvc: { search: Mock<() => Promise<Chord[]>> }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirmSvc: { confirm: Mock }
  let mockMsgSvc: { add: Mock }

  beforeEach(() => {
    mockProgressionSvc = {
      getAll: vi.fn<() => Promise<ChordProgression[]>>().mockResolvedValue([PROGRESSION]),
      delete: vi
        .fn<() => Promise<DeleteChordProgressionResult>>()
        .mockResolvedValue({ affectedExercises: 0 }),
    }
    mockChordSvc = {
      search: vi.fn<() => Promise<Chord[]>>().mockResolvedValue([CHORD]),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: vi.fn() }
    mockMsgSvc = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: ChordProgressionService, useValue: mockProgressionSvc },
        { provide: ChordService, useValue: mockChordSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(k: string) => string>((k) => k) },
        },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new LibraryChordProgressionsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads progressions and populates chord cache in parallel', async () => {
      await comp.ngOnInit()
      expect(mockProgressionSvc.getAll).toHaveBeenCalled()
      expect(mockChordSvc.search).toHaveBeenCalledWith('')
      expect(comp.allProgressions().length).toBe(1)
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('resolves chord names via chordNameById after cache load', async () => {
      await comp.ngOnInit()
      expect(comp.chordNameById('c1')).toBe('C')
    })

    it('falls back to chord id when not in cache', () => {
      expect(comp.chordNameById('unknown-id')).toBe('unknown-id')
    })

    it('shows error toast when getAll fails', async () => {
      mockProgressionSvc.getAll.mockRejectedValue(new Error('network'))
      await comp.ngOnInit()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(PROGRESSION)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls service.delete on accept', async () => {
      mockProgressionSvc.getAll.mockResolvedValue([])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PROGRESSION)
      await acceptPromise!
      expect(mockProgressionSvc.delete).toHaveBeenCalledWith('cp-1')
    })

    it('reloads progressions after deletion', async () => {
      mockProgressionSvc.getAll.mockResolvedValue([])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PROGRESSION)
      await acceptPromise!
      expect(mockProgressionSvc.getAll).toHaveBeenCalled()
    })

    it('shows error toast when delete fails', async () => {
      mockProgressionSvc.delete.mockRejectedValue(new Error('delete error'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PROGRESSION)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })

    it('shows warn toast when the progression was referenced by exercises', async () => {
      mockProgressionSvc.delete.mockResolvedValue({ affectedExercises: 2 })
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PROGRESSION)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }))
    })

    it('does not show a toast when the progression had no references', async () => {
      mockProgressionSvc.delete.mockResolvedValue({ affectedExercises: 0 })
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PROGRESSION)
      await acceptPromise!
      expect(mockMsgSvc.add).not.toHaveBeenCalled()
    })
  })
})
