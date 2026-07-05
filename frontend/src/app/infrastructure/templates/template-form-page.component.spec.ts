import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { TemplateFormPageComponent } from './template-form-page.component'
import { TemplateService } from '../../application/template.service'
import { CategoryService } from '../../application/category.service'
import type { BlockDurationMode, BlockMode } from '../../domain/template'

interface TestBlock {
  mode: BlockMode
  categoryId: string
  exerciseId: string | null
  exerciseName: string | null
  durationMode: BlockDurationMode
  durationPercent: number
  durationSeconds: number | null
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

function makeBlocks(count: number): TestBlock[] {
  return Array.from({ length: count }, (_, i) => ({
    mode: 'category' as BlockMode,
    categoryId: 'cat',
    exerciseId: null,
    exerciseName: null,
    durationMode: 'percent' as BlockDurationMode,
    durationPercent: 0,
    durationSeconds: null,
    minExercises: 1,
    maxExercises: 5,
    inheritSubcategories: true,
    order: i + 1,
  }))
}

describe('TemplateFormPageComponent', () => {
  let comp: TemplateFormPageComponent

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: TemplateService, useValue: {} },
        { provide: CategoryService, useValue: {} },
        { provide: Router, useValue: { navigate: jest.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => null } } },
        },
        { provide: MessageService, useValue: { add: jest.fn() } },
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new TemplateFormPageComponent())
    comp.onTotalDurationChange(60)
  })

  const setBlocks = (n: number) => comp.blocks.set(makeBlocks(n) as never)
  const percents = () => comp.blocks().map((b) => b.durationPercent)
  const sum = () => percents().reduce((a, b) => a + b, 0)

  describe('percentage validation', () => {
    it('percentageOk is true only when integer sum equals 100', () => {
      setBlocks(2)
      comp.onPercentChange(comp.blocks()[0] as never, 60)
      comp.onPercentChange(comp.blocks()[1] as never, 40)
      expect(comp.totalPercent()).toBe(100)
      expect(comp.percentageOk()).toBe(true)
    })

    it('onPercentChange recomputes the total (bug fix)', () => {
      setBlocks(1)
      expect(comp.percentageOk()).toBe(false)
      comp.onPercentChange(comp.blocks()[0] as never, 100)
      expect(comp.totalPercent()).toBe(100)
      expect(comp.percentageOk()).toBe(true)
    })

    it('treats null percent as 0', () => {
      setBlocks(1)
      comp.onPercentChange(comp.blocks()[0] as never, null)
      expect(comp.blocks()[0].durationPercent).toBe(0)
    })
  })

  describe('distributeUniform', () => {
    it('divides 100 equally with remainder to the last block', () => {
      setBlocks(3)
      comp.distributeUniform()
      expect(percents()).toEqual([33, 33, 34])
      expect(sum()).toBe(100)
    })
  })

  describe('distributeIncremental', () => {
    it('produces ascending values summing to 100', () => {
      setBlocks(4)
      comp.distributionStep = 5
      comp.distributeIncremental()
      const p = percents()
      expect(sum()).toBe(100)
      expect(p[0]).toBeLessThan(p[1])
      expect(p[1]).toBeLessThan(p[2])
      expect(comp.distributionError()).toBeNull()
    })
  })

  describe('distributeDecremental', () => {
    it('produces descending values summing to 100', () => {
      setBlocks(4)
      comp.distributionStep = 5
      comp.distributeDecremental()
      const p = percents()
      expect(sum()).toBe(100)
      expect(p[0]).toBeGreaterThan(p[1])
      expect(p[1]).toBeGreaterThan(p[2])
    })
  })

  describe('distribution with too-large step', () => {
    it('sets an error and does not mutate the blocks', () => {
      setBlocks(4)
      comp.distributionStep = 20
      comp.distributeIncremental()
      expect(comp.distributionError()).toBe('template.distribution.error_step_too_large')
      expect(percents()).toEqual([0, 0, 0, 0])
    })
  })

  describe('fixed duration input', () => {
    it('updates duration when the shared control emits seconds', () => {
      setBlocks(1)
      const block = comp.blocks()[0]
      block.durationMode = 'fixed'

      comp.onDurationChange(block, 60)

      expect(block.durationSeconds).toBe(60)
    })
  })

  describe('onDrop', () => {
    it('reorders blocks and re-indexes the order field', () => {
      setBlocks(3)
      comp.blocks()[0].durationPercent = 10
      comp.blocks()[1].durationPercent = 20
      comp.blocks()[2].durationPercent = 30
      comp.onDrop({ previousIndex: 0, currentIndex: 2 } as never)
      const b = comp.blocks()
      expect(b.map((x) => x.order)).toEqual([1, 2, 3])
      // first block (was durationPercent 10) is now last
      expect(b[0].durationPercent).toBe(20)
      expect(b[1].durationPercent).toBe(30)
      expect(b[2].durationPercent).toBe(10)
    })
  })
})
