import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { TipEditPageComponent } from './tip-edit-page.component'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

const TIP: Tip = {
  id: 'tip-1',
  content: '<p>Original</p>',
  categoryId: null,
  weight: 1,
  timesShown: 2,
  lastShown: null,
  active: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

function makeRoute(id: string) {
  return { snapshot: { paramMap: { get: jest.fn().mockReturnValue(id) } } }
}

describe('TipEditPageComponent', () => {
  let comp: TipEditPageComponent
  let mockSvc: { getAll: jest.Mock; update: jest.Mock }
  let mockRouter: { navigate: jest.Mock }

  function setup(routeId: string) {
    TestBed.configureTestingModule({
      providers: [
        { provide: TipService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: makeRoute(routeId) },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new TipEditPageComponent())
  }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<Tip[]>>().mockResolvedValue([TIP]),
      update: jest.fn<() => Promise<Tip>>().mockResolvedValue(TIP),
    }
    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }
  })

  describe('ngOnInit', () => {
    it('calls getAll and finds the tip by route id', async () => {
      comp = setup('tip-1')
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(comp.tip()).toEqual(TIP)
    })

    it('populates content from the found tip', async () => {
      comp = setup('tip-1')
      await comp.ngOnInit()
      expect(comp.content).toBe('<p>Original</p>')
    })

    it('sets tip to null when id is not found', async () => {
      comp = setup('unknown-id')
      await comp.ngOnInit()
      expect(comp.tip()).toBeNull()
    })

    it('sets loading to false after completion', async () => {
      comp = setup('tip-1')
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })
  })

  describe('isEmpty', () => {
    beforeEach(() => {
      comp = setup('tip-1')
    })

    it('returns true for empty content', () => {
      comp.content = ''
      expect(comp.isEmpty()).toBe(true)
    })

    it('returns false for real content', () => {
      comp.content = '<p>Some text</p>'
      expect(comp.isEmpty()).toBe(false)
    })
  })

  describe('save', () => {
    beforeEach(async () => {
      comp = setup('tip-1')
      await comp.ngOnInit()
    })

    it('calls update with the tip id and new content', async () => {
      comp.content = '<p>Updated</p>'
      await comp.save()
      expect(mockSvc.update).toHaveBeenCalledWith('tip-1', { content: '<p>Updated</p>' })
    })

    it('navigates to /tips after successful update', async () => {
      comp.content = '<p>Updated</p>'
      await comp.save()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips'])
    })

    it('does NOT call update when content is empty', async () => {
      comp.content = ''
      await comp.save()
      expect(mockSvc.update).not.toHaveBeenCalled()
    })

    it('does NOT navigate when content is empty', async () => {
      comp.content = ''
      await comp.save()
      expect(mockRouter.navigate).not.toHaveBeenCalled()
    })
  })

  describe('save — tip not loaded', () => {
    it('does NOT call update when tip is null', async () => {
      comp = setup('tip-1')
      // tip not set (ngOnInit not called)
      comp.content = '<p>Some text</p>'
      await comp.save()
      expect(mockSvc.update).not.toHaveBeenCalled()
    })
  })

  describe('back', () => {
    it('navigates to /tips', () => {
      comp = setup('tip-1')
      comp.back()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips'])
    })
  })
})
