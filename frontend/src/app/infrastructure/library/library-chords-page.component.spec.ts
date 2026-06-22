import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryChordsPageComponent } from './library-chords-page.component'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'

const CHORD_A: Chord = { id: 'c1', name: 'Am' }
const CHORD_B: Chord = { id: 'c2', name: 'Bm' }

describe('LibraryChordsPageComponent', () => {
  let comp: LibraryChordsPageComponent
  let mockChordSvc: { search: jest.Mock; create: jest.Mock; update: jest.Mock; delete: jest.Mock }
  let mockRouter: { navigate: jest.Mock }
  let mockConfirmSvc: { confirm: jest.Mock }
  let mockMsgSvc: { add: jest.Mock }

  beforeEach(() => {
    mockChordSvc = {
      search: jest.fn<() => Promise<Chord[]>>().mockResolvedValue([CHORD_A, CHORD_B]),
      create: jest.fn<() => Promise<Chord>>().mockResolvedValue(CHORD_A),
      update: jest.fn<() => Promise<Chord>>().mockResolvedValue(CHORD_A),
      delete: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockRouter = { navigate: jest.fn().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: jest.fn() }
    mockMsgSvc = { add: jest.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: ChordService, useValue: mockChordSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        { provide: TranslateService, useValue: { instant: jest.fn((k: string) => k) } },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new LibraryChordsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads all chords via search("")', async () => {
      await comp.ngOnInit()
      expect(mockChordSvc.search).toHaveBeenCalledWith('')
      expect(comp.chords().length).toBe(2)
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('shows error toast when search fails', async () => {
      mockChordSvc.search.mockRejectedValue(new Error('network'))
      await comp.ngOnInit()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onFormSave — create', () => {
    it('calls chordService.create when no editingId', async () => {
      comp.formName = 'Dm'
      await comp.onFormSave()
      expect(mockChordSvc.create).toHaveBeenCalledWith('Dm')
      expect(mockChordSvc.update).not.toHaveBeenCalled()
    })

    it('reloads chords after creating', async () => {
      comp.formName = 'Dm'
      await comp.onFormSave()
      expect(mockChordSvc.search).toHaveBeenCalledWith('')
    })

    it('resets the form after creating', async () => {
      comp.formName = 'Dm'
      await comp.onFormSave()
      expect(comp.formName).toBe('')
      expect(comp.showForm).toBe(false)
    })
  })

  describe('onFormSave — update', () => {
    it('calls chordService.update with the editing id', async () => {
      comp.editingId.set('c1')
      comp.formName = 'Am7'
      await comp.onFormSave()
      expect(mockChordSvc.update).toHaveBeenCalledWith('c1', 'Am7')
      expect(mockChordSvc.create).not.toHaveBeenCalled()
    })

    it('clears editingId after updating', async () => {
      comp.editingId.set('c1')
      comp.formName = 'Am7'
      await comp.onFormSave()
      expect(comp.editingId()).toBeNull()
    })
  })

  describe('onFormSave — validation', () => {
    it('does NOT call any service when formName is blank', async () => {
      comp.formName = '   '
      await comp.onFormSave()
      expect(mockChordSvc.create).not.toHaveBeenCalled()
      expect(mockChordSvc.update).not.toHaveBeenCalled()
    })

    it('shows error toast when service throws', async () => {
      mockChordSvc.create.mockRejectedValue(new Error('server error'))
      comp.formName = 'Em'
      await comp.onFormSave()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(CHORD_A)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls chordService.delete on accept', async () => {
      mockChordSvc.search.mockResolvedValue([CHORD_B])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(CHORD_A)
      await acceptPromise!
      expect(mockChordSvc.delete).toHaveBeenCalledWith('c1')
    })

    it('shows error toast when delete fails', async () => {
      mockChordSvc.delete.mockRejectedValue(new Error('delete failed'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(CHORD_A)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('filteredByNote', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('filters chords by selected note prefix', () => {
      comp.selectedNote.set('A')
      expect(comp.filteredByNote().every((c) => c.name.toLowerCase().startsWith('a'))).toBe(true)
    })

    it('returns all chords when no note is selected', () => {
      comp.selectedNote.set(null)
      expect(comp.filteredByNote().length).toBe(2)
    })
  })

  describe('viewDetail', () => {
    it('navigates to /library/chords/:id', () => {
      comp.viewDetail(CHORD_A)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chords', 'c1'])
    })
  })
})
