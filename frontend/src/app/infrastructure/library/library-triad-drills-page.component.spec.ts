import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryTriadDrillsPageComponent } from './library-triad-drills-page.component'
import { TriadDrillService } from '../../application/triad-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { TriadDrill } from '../../domain/triad-drill'
import type { Scale } from '../../domain/scale'

const mkScale = (id: string, name: string): Scale => ({
  id,
  root: 'C',
  scaleTypeId: 'st-1',
  scaleType: {
    id: 'st-1',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  name,
  fingerings: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})

const mkDrill = (
  overrides: Partial<TriadDrill> & Pick<TriadDrill, 'id' | 'name' | 'scaleId'>,
): TriadDrill => ({
  selectedDegrees: [0, 3, 4],
  stringSets: ['4-3-2'],
  inversionMode: 'fixed',
  inversion: 'root',
  fretFrom: 0,
  fretTo: 12,
  sequenceLength: 8,
  advanceMode: 'bpm',
  beatsPerChord: 4,
  source: 'user',
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
})

const SCALE = mkScale('scale-1', 'G Major')
const DRILL_A = mkDrill({
  id: 'd1',
  name: 'Primary triads',
  scaleId: 'scale-1',
  advanceMode: 'bpm',
})
const DRILL_B = mkDrill({
  id: 'd2',
  name: 'Secondary triads',
  scaleId: 'scale-1',
  advanceMode: 'manual',
})

describe('LibraryTriadDrillsPageComponent', () => {
  let comp: LibraryTriadDrillsPageComponent
  let mockDrillSvc: {
    getAll: Mock<() => Promise<TriadDrill[]>>
    create: Mock<() => Promise<TriadDrill>>
    delete: Mock<() => Promise<void>>
  }
  let mockScaleSvc: { getAll: Mock<() => Promise<Scale[]>> }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirmSvc: { confirm: Mock }
  let mockMsgSvc: { add: Mock }

  beforeEach(() => {
    mockDrillSvc = {
      getAll: vi.fn<() => Promise<TriadDrill[]>>().mockResolvedValue([DRILL_A, DRILL_B]),
      create: vi.fn<() => Promise<TriadDrill>>().mockResolvedValue({ ...DRILL_A, id: 'd-copy' }),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockScaleSvc = { getAll: vi.fn<() => Promise<Scale[]>>().mockResolvedValue([SCALE]) }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: vi.fn() }
    mockMsgSvc = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: TriadDrillService, useValue: mockDrillSvc },
        { provide: ScaleService, useValue: mockScaleSvc },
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
    comp = runInInjectionContext(env, () => new LibraryTriadDrillsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads drills and scales in parallel', async () => {
      comp.ngOnInit()
      await Promise.resolve()
      await Promise.resolve()
      expect(mockDrillSvc.getAll).toHaveBeenCalled()
      expect(mockScaleSvc.getAll).toHaveBeenCalled()
      expect(comp.allDrills().length).toBe(2)
      expect(comp.scaleNameById().get('scale-1')).toBe('G Major')
    })

    it('shows an error toast when load fails', async () => {
      mockDrillSvc.getAll.mockRejectedValue(new Error('network'))
      comp.ngOnInit()
      await Promise.resolve()
      await Promise.resolve()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('filteredDrills', () => {
    beforeEach(async () => {
      comp.ngOnInit()
      await Promise.resolve()
      await Promise.resolve()
    })

    it('returns all drills with no active filters', () => {
      expect(comp.filteredDrills().length).toBe(2)
    })

    it('filters by search query, case-insensitively', () => {
      comp.searchQuery.set('primary')
      expect(comp.filteredDrills().map((d) => d.id)).toEqual(['d1'])
    })

    it('filters by advance mode', () => {
      comp.toggleAdvanceMode('manual')
      expect(comp.filteredDrills().map((d) => d.id)).toEqual(['d2'])
    })
  })

  describe('hasActiveFilters / clearFilters', () => {
    it('resets search and advance-mode filters', () => {
      comp.searchQuery.set('x')
      comp.toggleAdvanceMode('bpm')
      expect(comp.hasActiveFilters()).toBe(true)
      comp.clearFilters()
      expect(comp.hasActiveFilters()).toBe(false)
    })
  })

  describe('editDrill', () => {
    it('navigates to the edit route', () => {
      comp.editDrill(DRILL_A)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/triad-drills', 'd1', 'edit'])
    })
  })

  describe('duplicateDrill', () => {
    it('creates a copy and opens it for editing', async () => {
      await comp.duplicateDrill(DRILL_A)

      expect(mockDrillSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'library.triad_drill.duplicate_prefix Primary triads',
          scaleId: 'scale-1',
        }),
      )
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/triad-drills', 'd-copy', 'edit'])
    })

    it('shows an error toast when duplication fails', async () => {
      mockDrillSvc.create.mockRejectedValueOnce(new Error('boom'))
      await comp.duplicateDrill(DRILL_A)
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('calls service.delete on accept and reloads', async () => {
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(DRILL_A)
      await acceptPromise!
      expect(mockDrillSvc.delete).toHaveBeenCalledWith('d1')
    })

    it('shows an error toast when delete fails', async () => {
      mockDrillSvc.delete.mockRejectedValue(new Error('boom'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(DRILL_A)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })

    it('shows a blocked-delete message when referenced by exercises', async () => {
      mockDrillSvc.delete.mockRejectedValue(
        new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 4 } }),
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
