import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryTriadShapesPageComponent } from './library-triad-shapes-page.component'
import { TriadShapeService } from '../../application/triad-shape.service'
import type { TriadShape } from '../../domain/triad-shape'

const mkShape = (overrides: Partial<TriadShape> & Pick<TriadShape, 'id'>): TriadShape => ({
  quality: 'major',
  stringSet: '4-3-2',
  inversion: 'root',
  notes: [
    { string: 4, fretOffset: 2 },
    { string: 3, fretOffset: 1 },
    { string: 2, fretOffset: 0 },
  ],
  source: 'seed',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
})

const SHAPE_A = mkShape({ id: 's1', quality: 'major', stringSet: '4-3-2', inversion: 'root' })
const SHAPE_B = mkShape({ id: 's2', quality: 'minor', stringSet: '5-4-3', inversion: 'first' })

describe('LibraryTriadShapesPageComponent', () => {
  let comp: LibraryTriadShapesPageComponent
  let mockTriadShapeSvc: {
    getAll: Mock<() => Promise<TriadShape[]>>
    update: Mock<() => Promise<TriadShape>>
    restoreDefault: Mock<() => Promise<TriadShape>>
  }
  let mockMsgSvc: { add: Mock }

  beforeEach(() => {
    mockTriadShapeSvc = {
      getAll: vi.fn<() => Promise<TriadShape[]>>().mockResolvedValue([SHAPE_A, SHAPE_B]),
      update: vi.fn<() => Promise<TriadShape>>(),
      restoreDefault: vi.fn<() => Promise<TriadShape>>(),
    }
    mockMsgSvc = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: TriadShapeService, useValue: mockTriadShapeSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(k: string) => string>((k) => k) },
        },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new LibraryTriadShapesPageComponent())
  })

  describe('loadShapes', () => {
    it('populates shapes() and clears loading', async () => {
      await comp.loadShapes()
      expect(comp.shapes().map((s) => s.id)).toEqual(['s1', 's2'])
      expect(comp.loading()).toBe(false)
    })

    it('shows an error toast and clears loading when the fetch fails', async () => {
      mockTriadShapeSvc.getAll.mockRejectedValue(new Error('network'))
      await comp.loadShapes()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
      expect(comp.loading()).toBe(false)
    })
  })

  describe('shapeAt', () => {
    beforeEach(async () => {
      await comp.loadShapes()
    })

    it('finds the shape matching the active quality, string set and inversion', () => {
      comp.activeQuality.set('major')
      expect(comp.shapeAt('4-3-2', 'root')?.id).toBe('s1')
    })

    it('returns undefined when no shape matches the active quality', () => {
      comp.activeQuality.set('major')
      expect(comp.shapeAt('5-4-3', 'first')).toBeUndefined()
    })

    it('scopes results to the active quality tab, not the full shapes() list', () => {
      comp.activeQuality.set('minor')
      expect(comp.shapeAt('4-3-2', 'root')).toBeUndefined()
      expect(comp.shapeAt('5-4-3', 'first')?.id).toBe('s2')
    })
  })

  describe('editorTitle', () => {
    it('joins quality, string set and inversion translations with a middle dot', () => {
      expect(comp.editorTitle(SHAPE_A)).toBe(
        'library.triad_shape.quality.major · library.triad_shape.string_set.4-3-2 · library.triad_shape.inversion.root',
      )
    })
  })

  describe('openEditor / closeEditor', () => {
    it('openEditor sets editingShape()', () => {
      comp.openEditor(SHAPE_A)
      expect(comp.editingShape()).toEqual(SHAPE_A)
    })

    it('closeEditor clears editingShape()', () => {
      comp.openEditor(SHAPE_A)
      comp.closeEditor()
      expect(comp.editingShape()).toBeNull()
    })
  })

  describe('save', () => {
    it('updates the matching entry in shapes(), closes the editor and shows a success toast', async () => {
      await comp.loadShapes()
      comp.openEditor(SHAPE_A)
      const updated = { ...SHAPE_A, notes: [{ string: 4, fretOffset: 5 }] }
      mockTriadShapeSvc.update.mockResolvedValue(updated)

      await comp.save(SHAPE_A, updated.notes)

      expect(mockTriadShapeSvc.update).toHaveBeenCalledWith('s1', updated.notes)
      expect(comp.shapes().find((s) => s.id === 's1')).toEqual(updated)
      expect(comp.editingShape()).toBeNull()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('leaves shapes() and the open editor untouched, shows an error toast, when the update fails', async () => {
      await comp.loadShapes()
      comp.openEditor(SHAPE_A)
      mockTriadShapeSvc.update.mockRejectedValue(new Error('validation failed'))

      await comp.save(SHAPE_A, SHAPE_A.notes)

      expect(comp.shapes().find((s) => s.id === 's1')).toEqual(SHAPE_A)
      expect(comp.editingShape()).toEqual(SHAPE_A)
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('restoreOriginal', () => {
    it('updates the matching entry in shapes(), closes the editor if it was open for this shape, shows a success toast', async () => {
      await comp.loadShapes()
      comp.openEditor(SHAPE_A)
      const restored = { ...SHAPE_A, notes: SHAPE_A.notes }
      mockTriadShapeSvc.restoreDefault.mockResolvedValue(restored)

      await comp.restoreOriginal(SHAPE_A)

      expect(mockTriadShapeSvc.restoreDefault).toHaveBeenCalledWith('s1')
      expect(comp.shapes().find((s) => s.id === 's1')).toEqual(restored)
      expect(comp.editingShape()).toBeNull()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('does not close the editor when it is open for a different shape', async () => {
      await comp.loadShapes()
      comp.openEditor(SHAPE_B)
      mockTriadShapeSvc.restoreDefault.mockResolvedValue(SHAPE_A)

      await comp.restoreOriginal(SHAPE_A)

      expect(comp.editingShape()).toEqual(SHAPE_B)
    })

    it('shows an error toast and leaves shapes() untouched when the restore fails', async () => {
      await comp.loadShapes()
      mockTriadShapeSvc.restoreDefault.mockRejectedValue(new Error('boom'))

      await comp.restoreOriginal(SHAPE_A)

      expect(comp.shapes().find((s) => s.id === 's1')).toEqual(SHAPE_A)
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })
})
