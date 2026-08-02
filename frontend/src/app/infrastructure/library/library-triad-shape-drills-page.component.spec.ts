import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryTriadShapeDrillsPageComponent } from './library-triad-shape-drills-page.component'
import { TriadShapeDrillService } from '../../application/triad-shape-drill.service'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'

const mkDrill = (
  overrides: Partial<TriadShapeDrill> & Pick<TriadShapeDrill, 'id' | 'name'>,
): TriadShapeDrill => ({
  roots: ['C'],
  qualities: ['major'],
  stringSets: ['4-3-2'],
  inversions: ['root'],
  fretFrom: 0,
  fretTo: 12,
  sequenceLength: 8,
  timer: { mode: 'free' },
  source: 'user',
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
})

const DRILL_A = mkDrill({
  id: 'd1',
  name: 'Major fluency',
  roots: ['C', 'D', 'E'],
  qualities: ['major'],
  timer: { mode: 'countdown', seconds: 20 },
})
const DRILL_B = mkDrill({ id: 'd2', name: 'Minor fluency', timer: { mode: 'free' } })

describe('LibraryTriadShapeDrillsPageComponent', () => {
  let comp: LibraryTriadShapeDrillsPageComponent
  let mockService: {
    getAll: Mock<() => Promise<TriadShapeDrill[]>>
    create: Mock<() => Promise<TriadShapeDrill>>
    delete: Mock<() => Promise<void>>
  }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirmSvc: { confirm: Mock }
  let mockMsgSvc: { add: Mock }

  beforeEach(() => {
    mockService = {
      getAll: vi.fn<() => Promise<TriadShapeDrill[]>>().mockResolvedValue([DRILL_A, DRILL_B]),
      create: vi
        .fn<() => Promise<TriadShapeDrill>>()
        .mockResolvedValue({ ...DRILL_A, id: 'd-copy' }),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: vi.fn() }
    mockMsgSvc = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: TriadShapeDrillService, useValue: mockService },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        {
          provide: TranslateService,
          useValue: {
            instant: vi.fn<(k: string, p?: { name?: string }) => string>((k, p) => p?.name ?? k),
          },
        },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new LibraryTriadShapeDrillsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads all drills', async () => {
      await comp.ngOnInit()
      expect(mockService.getAll).toHaveBeenCalled()
      expect(comp.allDrills().length).toBe(2)
    })

    it('shows an error toast when load fails', async () => {
      mockService.getAll.mockRejectedValue(new Error('network'))
      await comp.ngOnInit()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('filteredDrills', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('returns all drills with no active filters', () => {
      expect(comp.filteredDrills().length).toBe(2)
    })

    it('filters by search query, case-insensitively, over the name', () => {
      comp.searchQuery.set('major')
      expect(comp.filteredDrills().map((d) => d.id)).toEqual(['d1'])
    })

    it('filters by selected timer mode', () => {
      comp.toggleTimerMode('countdown')
      expect(comp.filteredDrills().map((d) => d.id)).toEqual(['d1'])
    })

    it('combines search and timer mode filters with AND logic', () => {
      comp.searchQuery.set('minor')
      comp.toggleTimerMode('countdown')
      expect(comp.filteredDrills().length).toBe(0)
    })
  })

  describe('hasActiveFilters', () => {
    it('is false with no filters', () => {
      expect(comp.hasActiveFilters()).toBe(false)
    })

    it('is true once a search query or timer mode filter is set', () => {
      comp.searchQuery.set('x')
      expect(comp.hasActiveFilters()).toBe(true)
      comp.clearFilters()
      comp.toggleTimerMode('free')
      expect(comp.hasActiveFilters()).toBe(true)
    })
  })

  describe('clearFilters', () => {
    it('resets search query and timer mode selection', () => {
      comp.searchQuery.set('major')
      comp.toggleTimerMode('countdown')
      comp.clearFilters()
      expect(comp.searchQuery()).toBe('')
      expect(comp.selectedTimerModes().size).toBe(0)
    })
  })

  describe('label helpers', () => {
    it('fretRangeLabel joins fretFrom–fretTo', () => {
      expect(comp.fretRangeLabel(DRILL_A)).toBe('0–12')
    })

    it('poolSizeLabel multiplies pool sizes as a compact string', () => {
      expect(comp.poolSizeLabel(DRILL_A)).toBe('3×1×1×1')
    })
  })

  describe('editDrill', () => {
    it('navigates to the edit route', () => {
      comp.editDrill(DRILL_A)
      expect(mockRouter.navigate).toHaveBeenCalledWith([
        '/library/triad-shape-drills',
        'd1',
        'edit',
      ])
    })
  })

  describe('duplicateDrill', () => {
    it('creates a copy and opens it for editing', async () => {
      await comp.duplicateDrill(DRILL_A)

      expect(mockService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'library.triad_shape_drill.duplicate_prefix Major fluency',
          roots: ['C', 'D', 'E'],
        }),
      )
      expect(mockRouter.navigate).toHaveBeenCalledWith([
        '/library/triad-shape-drills',
        'd-copy',
        'edit',
      ])
    })

    it('shows an error toast when duplication fails', async () => {
      mockService.create.mockRejectedValueOnce(new Error('boom'))
      await comp.duplicateDrill(DRILL_A)
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(DRILL_A)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls service.delete on accept and reloads', async () => {
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(DRILL_A)
      await acceptPromise!
      expect(mockService.delete).toHaveBeenCalledWith('d1')
    })

    it('shows an error toast when delete fails', async () => {
      mockService.delete.mockRejectedValue(new Error('boom'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(DRILL_A)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })

    it('shows a blocked-delete message when referenced by exercises', async () => {
      mockService.delete.mockRejectedValue(
        new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 3 } }),
      )
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(DRILL_A)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: DRILL_A.name }),
      )
    })
  })
})
