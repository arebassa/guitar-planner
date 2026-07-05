import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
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
  let mockSvc: jest.Mocked<TipService>
  let mockRouter: { navigate: jest.Mock }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<Tip[]>>().mockResolvedValue([TIP_1, TIP_2]),
      getNext: jest.fn(),
      create: jest.fn(),
      update: jest.fn<() => Promise<Tip>>().mockResolvedValue(TIP_1),
      delete: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<TipService>

    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }

    TestBed.configureTestingModule({
      providers: [
        { provide: TipService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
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
    it('navigates to /tips/:id/edit', () => {
      comp.editTip(TIP_1)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips', 't1', 'edit'])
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

  describe('remove', () => {
    it('calls delete with the tip id', async () => {
      mockSvc.getAll.mockResolvedValue([TIP_2])
      await comp.remove('t1')
      expect(mockSvc.delete).toHaveBeenCalledWith('t1')
    })

    it('reloads list after deleting', async () => {
      mockSvc.getAll.mockResolvedValue([])
      await comp.remove('t1')
      expect(mockSvc.getAll).toHaveBeenCalledTimes(1)
    })
  })
})
