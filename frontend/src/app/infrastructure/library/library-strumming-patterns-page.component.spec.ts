import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryStrummingPatternsPageComponent } from './library-strumming-patterns-page.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

const PATTERN: StrummingPattern = {
  id: 'sp-1',
  name: 'Rock 1',
  timeSignature: '4/4',
  subdivision: 'sixteenth',
  bars: 2,
  generationMode: 'fixed',
  pattern: [],
}

describe('LibraryStrummingPatternsPageComponent', () => {
  let comp: LibraryStrummingPatternsPageComponent
  let mockSvc: { getAll: jest.Mock; delete: jest.Mock }
  let mockRouter: { navigate: jest.Mock }
  let mockConfirmSvc: { confirm: jest.Mock }
  let mockMsgSvc: { add: jest.Mock }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<StrummingPattern[]>>().mockResolvedValue([PATTERN]),
      delete: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockRouter = { navigate: jest.fn().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: jest.fn() }
    mockMsgSvc = { add: jest.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: StrummingPatternService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        { provide: TranslateService, useValue: { instant: jest.fn((k: string) => k) } },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new LibraryStrummingPatternsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads all patterns from service', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(comp.patterns().length).toBe(1)
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('shows error toast when getAll fails', async () => {
      mockSvc.getAll.mockRejectedValue(new Error('network'))
      await comp.ngOnInit()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(PATTERN)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls service.delete on accept', async () => {
      mockSvc.getAll.mockResolvedValue([])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PATTERN)
      await acceptPromise!
      expect(mockSvc.delete).toHaveBeenCalledWith('sp-1')
    })

    it('reloads patterns after deletion', async () => {
      mockSvc.getAll.mockResolvedValue([])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PATTERN)
      await acceptPromise!
      expect(mockSvc.getAll).toHaveBeenCalled()
    })

    it('shows error toast when delete fails', async () => {
      mockSvc.delete.mockRejectedValue(new Error('delete error'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PATTERN)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })
})
