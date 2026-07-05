import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { TipNewPageComponent } from './tip-new-page.component'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

const CREATED_TIP: Tip = {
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

describe('TipNewPageComponent', () => {
  let comp: TipNewPageComponent
  let mockSvc: { create: jest.Mock }
  let mockRouter: { navigate: jest.Mock }

  beforeEach(() => {
    mockSvc = { create: jest.fn<() => Promise<Tip>>().mockResolvedValue(CREATED_TIP) }
    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }

    TestBed.configureTestingModule({
      providers: [
        { provide: TipService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new TipNewPageComponent())
  })

  describe('isEmpty', () => {
    it('returns true for an empty string', () => {
      comp.content = ''
      expect(comp.isEmpty()).toBe(true)
    })

    it('returns true for the Quill empty paragraph', () => {
      comp.content = '<p><br></p>'
      expect(comp.isEmpty()).toBe(true)
    })

    it('returns true for whitespace-only HTML', () => {
      comp.content = '<p>   </p>'
      expect(comp.isEmpty()).toBe(true)
    })

    it('returns false for content with text', () => {
      comp.content = '<p>Hello world</p>'
      expect(comp.isEmpty()).toBe(false)
    })
  })

  describe('save', () => {
    it('calls svc.create with the current content', async () => {
      comp.content = '<p>My tip</p>'
      await comp.save()
      expect(mockSvc.create).toHaveBeenCalledWith({ content: '<p>My tip</p>' })
    })

    it('does NOT call svc when content is empty', async () => {
      comp.content = ''
      await comp.save()
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('navigates to /tips after successful save', async () => {
      comp.content = '<p>My tip</p>'
      await comp.save()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips'])
    })

    it('does NOT navigate when content is empty', async () => {
      comp.content = ''
      await comp.save()
      expect(mockRouter.navigate).not.toHaveBeenCalled()
    })
  })

  describe('back', () => {
    it('navigates to /tips', () => {
      comp.back()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/tips'])
    })
  })
})
