import { vi, type Mock, type Mocked } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { TipsPageComponent } from './tips-page.component'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

const TIP_1: Tip = {
  id: 't1',
  content: '<p>Hello</p>',
  categoryId: null,
  weight: 1,
  timesShown: 0,
  lastShown: null,
  active: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}
const TIP_2: Tip = {
  id: 't2',
  content: '<p>World</p>',
  categoryId: null,
  weight: 1,
  timesShown: 3,
  lastShown: null,
  active: false,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('TipsPageComponent', () => {
  let comp: TipsPageComponent
  let mockSvc: Mocked<TipService>
  let mockRouter: { navigate: Mock }
  let mockConfirmSvc: { confirm: Mock }
  let mockMsgSvc: { add: Mock }

  beforeEach(() => {
    mockSvc = {
      getAll: vi.fn<() => Promise<Tip[]>>().mockResolvedValue([TIP_1, TIP_2]),
      getNext: vi.fn(),
      create: vi.fn<() => Promise<Tip>>().mockResolvedValue({ ...TIP_1, id: 't-copy' }),
      update: vi.fn<() => Promise<Tip>>().mockResolvedValue(TIP_1),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    } as unknown as Mocked<TipService>

    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: vi.fn() }
    mockMsgSvc = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: TipService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: MessageService, useValue: mockMsgSvc },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: TranslateService, useValue: { instant: vi.fn((key: string) => key) } },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new TipsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads tips from service', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect((comp as any).tips().length).toBe(2)
    })

    it('sets loading false after load', async () => {
      await comp.ngOnInit()
      expect((comp as any).loading()).toBe(false)
    })
  })

  describe('createTip', () => {
    it('navigates to /tips/new', () => {
      comp.createTip()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips', 'new'])
    })
  })

  describe('editTip', () => {
    it('navigates to /tips/:id for view mode', () => {
      comp.viewTip(TIP_1)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips', 't1'])
    })

    it('navigates to /tips/:id/edit', () => {
      comp.editTip(TIP_1)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips', 't1', 'edit'])
    })
  })

  describe('duplicateTip', () => {
    it('creates a copy and opens it for editing', async () => {
      mockSvc.getAll.mockResolvedValue([TIP_1])

      await comp.duplicateTip(TIP_1)

      expect(mockSvc.create).toHaveBeenCalledWith({
        content: '<p>Hello</p>',
        categoryId: null,
        weight: 1,
      })
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips', 't-copy', 'edit'])
    })
  })

  describe('toggleActive', () => {
    it('calls update with flipped active value', async () => {
      mockSvc.getAll.mockResolvedValue([TIP_1])
      await comp.toggleActive(TIP_1)
      expect(mockSvc.update).toHaveBeenCalledWith('t1', { active: false })
    })

    it('reloads list after toggling', async () => {
      mockSvc.getAll.mockResolvedValue([TIP_1])
      await comp.toggleActive(TIP_1)
      expect(mockSvc.getAll).toHaveBeenCalledTimes(1)
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(TIP_1)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls delete with the tip id on accept', async () => {
      mockSvc.getAll.mockResolvedValue([TIP_2])
      comp.confirmDelete(TIP_1)
      const { accept } = mockConfirmSvc.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockSvc.delete).toHaveBeenCalledWith('t1')
    })

    it('reloads list after deleting', async () => {
      mockSvc.getAll.mockResolvedValue([])
      comp.confirmDelete(TIP_1)
      const { accept } = mockConfirmSvc.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockSvc.getAll).toHaveBeenCalledTimes(1)
    })

    it('shows an error toast when delete fails', async () => {
      mockSvc.delete.mockRejectedValueOnce(new Error('network'))
      comp.confirmDelete(TIP_1)
      const { accept } = mockConfirmSvc.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })
})
