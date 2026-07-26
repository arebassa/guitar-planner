import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryChordDetailPageComponent } from './library-chord-detail-page.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import type { Chord } from '../../domain/chord'
import type { ChordFingering } from '../../domain/chord-fingering'

const CHORD: Chord = {
  id: 'chord-1',
  name: 'Am',
  root: 'A',
  quality: 'm',
  difficulty: 2,
  tags: ['open'],
  fingeringsCount: 0,
  cagedShapesCovered: [],
}
const FINGERING: ChordFingering = {
  id: 'f1',
  chordId: 'chord-1',
  label: 'Open Am',
  fingeringData: {
    version: 1,
    startFret: 1,
    strings: Array.from({ length: 6 }, () => ({ type: 'open' as const })),
    barre: null,
  },
  cagedShape: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

function makeRoute(id: string) {
  return { snapshot: { paramMap: { get: vi.fn().mockReturnValue(id) } } }
}

describe('LibraryChordDetailPageComponent', () => {
  let comp: LibraryChordDetailPageComponent
  let mockChordSvc: {
    getById: Mock<() => Promise<Chord>>
    delete: Mock<() => Promise<void>>
  }
  let mockFingeringSvc: {
    getAll: Mock<() => Promise<ChordFingering[]>>
    create: Mock<() => Promise<ChordFingering>>
    update: Mock<() => Promise<ChordFingering>>
    delete: Mock<() => Promise<void>>
  }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirmSvc: { confirm: Mock }
  let mockMsgSvc: { add: Mock }

  beforeEach(() => {
    mockChordSvc = {
      getById: vi.fn<() => Promise<Chord>>().mockResolvedValue(CHORD),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockFingeringSvc = {
      getAll: vi.fn<() => Promise<ChordFingering[]>>().mockResolvedValue([FINGERING]),
      create: vi.fn<() => Promise<ChordFingering>>().mockResolvedValue(FINGERING),
      update: vi.fn<() => Promise<ChordFingering>>().mockResolvedValue(FINGERING),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: vi.fn() }
    mockMsgSvc = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: ChordService, useValue: mockChordSvc },
        { provide: ChordFingeringService, useValue: mockFingeringSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: makeRoute('chord-1') },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(k: string) => string>((k) => k) },
        },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new LibraryChordDetailPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads the chord and its fingerings', async () => {
      await comp.ngOnInit()
      expect(mockChordSvc.getById).toHaveBeenCalledWith('chord-1')
      expect(mockFingeringSvc.getAll).toHaveBeenCalledWith('chord-1')
      expect(comp.chord()).toEqual(CHORD)
      expect(comp.fingerings().length).toBe(1)
    })

    it('sets loadError on failure', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      mockChordSvc.getById.mockRejectedValue(new Error('not found'))
      try {
        await comp.ngOnInit()
        expect(comp.loadError()).toBe(true)
      } finally {
        consoleError.mockRestore()
      }
    })
  })

  describe('saveNew', () => {
    it('calls fingeringService.create with chordId and form data', async () => {
      comp.editorForm.controls.label.setValue('Test')
      await comp.saveNew()
      expect(mockFingeringSvc.create).toHaveBeenCalledWith(
        'chord-1',
        expect.objectContaining({ label: 'Test' }),
      )
    })

    it('refreshes fingerings after creating', async () => {
      comp.editorForm.controls.label.setValue('Test')
      await comp.saveNew()
      expect(mockFingeringSvc.getAll).toHaveBeenCalledWith('chord-1')
    })

    it('does NOT call service when form is invalid (no label)', async () => {
      // label is required and starts empty
      await comp.saveNew()
      expect(mockFingeringSvc.create).not.toHaveBeenCalled()
    })

    it('shows error toast on service failure', async () => {
      mockFingeringSvc.create.mockRejectedValue(new Error('error'))
      comp.editorForm.controls.label.setValue('Test')
      await comp.saveNew()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })

    it('passes the selected cagedShape through to the service', async () => {
      comp.editorForm.controls.label.setValue('Test')
      comp.editorForm.controls.cagedShape.setValue('C')
      await comp.saveNew()
      expect(mockFingeringSvc.create).toHaveBeenCalledWith(
        'chord-1',
        expect.objectContaining({ cagedShape: 'C' }),
      )
    })

    it('shows a CAGED-shape-conflict toast on a 409 error', async () => {
      mockFingeringSvc.create.mockRejectedValue(
        Object.assign(new Error('conflict'), { status: 409 }),
      )
      comp.editorForm.controls.label.setValue('Test')
      await comp.saveNew()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          detail: 'library.chord.fingering.caged_shape_conflict',
        }),
      )
    })
  })

  describe('saveEdit', () => {
    it('calls fingeringService.update with chordId, fingeringId and form data', async () => {
      comp.editorForm.controls.label.setValue('Updated Am')
      await comp.saveEdit('f1')
      expect(mockFingeringSvc.update).toHaveBeenCalledWith(
        'chord-1',
        'f1',
        expect.objectContaining({ label: 'Updated Am' }),
      )
    })

    it('refreshes fingerings after updating', async () => {
      comp.editorForm.controls.label.setValue('Updated Am')
      await comp.saveEdit('f1')
      expect(mockFingeringSvc.getAll).toHaveBeenCalledWith('chord-1')
    })

    it('does NOT call service when form is invalid', async () => {
      await comp.saveEdit('f1')
      expect(mockFingeringSvc.update).not.toHaveBeenCalled()
    })

    it('shows error toast on service failure', async () => {
      mockFingeringSvc.update.mockRejectedValue(new Error('error'))
      comp.editorForm.controls.label.setValue('Updated Am')
      await comp.saveEdit('f1')
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('startEdit', () => {
    it('populates the form with the fingering cagedShape', () => {
      comp.startEdit({ ...FINGERING, cagedShape: 'E' })
      expect(comp.editorForm.controls.cagedShape.value).toBe('E')
    })
  })

  describe('startCreate', () => {
    it('resets cagedShape to null', () => {
      comp.editorForm.controls.cagedShape.setValue('G')
      comp.startCreate()
      expect(comp.editorForm.controls.cagedShape.value).toBeNull()
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(FINGERING)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls fingeringService.delete on accept', async () => {
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => accept())
      mockFingeringSvc.getAll.mockResolvedValue([])
      await comp.confirmDelete(FINGERING)
      expect(mockFingeringSvc.delete).toHaveBeenCalledWith('chord-1', 'f1')
    })
  })

  describe('displayMode (issue #379)', () => {
    it('defaults to "none" and offers Ninguno/Nota/Intervalo', () => {
      expect(comp.displayMode()).toBe('none')
      expect(comp.displayModeOptions.map((o) => o.value)).toEqual(['none', 'note', 'interval'])
    })
  })

  describe('navigateBack', () => {
    it('navigates to /library/chords', () => {
      comp.navigateBack()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chords'])
    })
  })

  describe('editChord', () => {
    it('navigates to /library/chords/:id/edit', () => {
      comp.editChord()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chords', 'chord-1', 'edit'])
    })
  })

  describe('confirmDeleteChord', () => {
    it('calls chordService.delete on accept and navigates back', async () => {
      await comp.ngOnInit()
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDeleteChord()
      await acceptPromise!
      expect(mockChordSvc.delete).toHaveBeenCalledWith('chord-1')
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chords'])
    })
  })
})
