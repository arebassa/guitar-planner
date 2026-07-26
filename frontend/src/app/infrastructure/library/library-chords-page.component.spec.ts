import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryChordsPageComponent } from './library-chords-page.component'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'

const mkChord = (overrides: Partial<Chord> & Pick<Chord, 'id' | 'name'>): Chord => ({
  root: null,
  quality: null,
  difficulty: null,
  tags: [],
  fingeringsCount: 0,
  cagedShapesCovered: [],
  ...overrides,
})

const CHORD_A = mkChord({
  id: 'c1',
  name: 'Am',
  root: 'A',
  quality: 'm',
  difficulty: 2,
  tags: ['open'],
  fingeringsCount: 2,
  cagedShapesCovered: ['C'],
})
const CHORD_B = mkChord({ id: 'c2', name: 'Bm', root: 'B', quality: 'm' })
const CHORD_C = mkChord({
  id: 'c3',
  name: 'C',
  root: 'C',
  quality: 'major',
  difficulty: 1,
  fingeringsCount: 5,
  cagedShapesCovered: ['C', 'A', 'G', 'E', 'D'],
})

describe('LibraryChordsPageComponent', () => {
  let comp: LibraryChordsPageComponent
  let mockChordSvc: {
    search: Mock<() => Promise<Chord[]>>
    create: Mock<() => Promise<Chord>>
    delete: Mock<() => Promise<void>>
    getTags: Mock<() => Promise<string[]>>
  }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirmSvc: { confirm: Mock }
  let mockMsgSvc: { add: Mock }

  beforeEach(() => {
    mockChordSvc = {
      search: vi.fn<() => Promise<Chord[]>>().mockResolvedValue([CHORD_A, CHORD_B, CHORD_C]),
      create: vi.fn<() => Promise<Chord>>().mockResolvedValue(CHORD_A),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      getTags: vi.fn<() => Promise<string[]>>().mockResolvedValue(['open']),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: vi.fn() }
    mockMsgSvc = { add: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: ChordService, useValue: mockChordSvc },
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
    comp = runInInjectionContext(env, () => new LibraryChordsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads chords and tags in parallel', async () => {
      await comp.ngOnInit()
      expect(mockChordSvc.search).toHaveBeenCalledWith('')
      expect(mockChordSvc.getTags).toHaveBeenCalled()
      expect(comp.allChords().length).toBe(3)
      expect(comp.allTags()).toEqual(['open'])
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('shows error toast when load fails', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      mockChordSvc.search.mockRejectedValue(new Error('network'))
      try {
        await comp.ngOnInit()
        expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
      } finally {
        consoleError.mockRestore()
      }
    })
  })

  describe('filteredChords', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('returns all chords when no filters active', () => {
      expect(comp.filteredChords().length).toBe(3)
    })

    it('filters by search query (case-insensitive)', () => {
      comp.searchQuery.set('am')
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c1'])
    })

    it('filters by selected root', () => {
      comp.toggleRootNatural('A')
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c1'])
    })

    it('filters by selected quality', () => {
      comp.toggleQuality('major')
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c3'])
    })

    it('filters by selected difficulty', () => {
      comp.toggleDifficulty(2)
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c1'])
    })

    it('filters by selected tag', () => {
      comp.toggleTag('open')
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c1'])
    })

    it('combines multiple filters with AND logic', () => {
      comp.toggleRootNatural('A')
      comp.toggleQuality('m')
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c1'])
    })

    it('returns empty when no chord matches combined filters', () => {
      comp.toggleRootNatural('A')
      comp.toggleQuality('major')
      expect(comp.filteredChords().length).toBe(0)
    })

    it('filters out chords with all 5 CAGED shapes covered when cagedIncompleteOnly is set', () => {
      comp.cagedIncompleteOnly.set(true)
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c1', 'c2'])
    })

    it('combines cagedIncompleteOnly with other filters via AND', () => {
      comp.cagedIncompleteOnly.set(true)
      comp.toggleRootNatural('A')
      expect(comp.filteredChords().map((c) => c.id)).toEqual(['c1'])
    })
  })

  describe('clearFilters', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('resets all filters', () => {
      comp.toggleRootNatural('A')
      comp.toggleQuality('m')
      comp.searchQuery.set('test')
      comp.cagedIncompleteOnly.set(true)
      comp.clearFilters()
      expect(comp.selectedRoots().size).toBe(0)
      expect(comp.selectedQualities().size).toBe(0)
      expect(comp.searchQuery()).toBe('')
      expect(comp.cagedIncompleteOnly()).toBe(false)
      expect(comp.filteredChords().length).toBe(3)
    })
  })

  describe('toggleRootNatural / toggleRootModifier / toggleQuality / toggleDifficulty / toggleTag', () => {
    it('toggles natural root on/off', () => {
      comp.toggleRootNatural('C')
      expect(comp.selectedRoots().has('C')).toBe(true)
      comp.toggleRootNatural('C')
      expect(comp.selectedRoots().has('C')).toBe(false)
    })

    it('combines natural roots with selected modifiers', () => {
      comp.toggleRootNatural('C')
      comp.toggleRootModifier('#')
      expect(comp.selectedRoots()).toEqual(new Set(['C', 'C#']))
    })

    it('toggles quality on/off', () => {
      comp.toggleQuality('m7')
      expect(comp.selectedQualities().has('m7')).toBe(true)
      comp.toggleQuality('m7')
      expect(comp.selectedQualities().has('m7')).toBe(false)
    })

    it('toggles difficulty on/off', () => {
      comp.toggleDifficulty(3)
      expect(comp.selectedDifficulties().has(3)).toBe(true)
      comp.toggleDifficulty(3)
      expect(comp.selectedDifficulties().has(3)).toBe(false)
    })
  })

  describe('viewDetail', () => {
    it('navigates to /library/chords/:id', () => {
      comp.viewDetail(CHORD_A)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chords', 'c1'])
    })
  })

  describe('editChord', () => {
    it('navigates to /library/chords/:id/edit', () => {
      comp.editChord(CHORD_A)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chords', 'c1', 'edit'])
    })
  })

  describe('onDuplicate', () => {
    it('creates a copy with duplicate_prefix + name and navigates to edit', async () => {
      await comp.onDuplicate(CHORD_A)
      expect(mockChordSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: expect.stringContaining('Am') }),
      )
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chords', 'c1', 'edit'])
    })

    it('shows error toast when duplicate fails', async () => {
      mockChordSvc.create.mockRejectedValue(new Error('error'))
      await comp.onDuplicate(CHORD_A)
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
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(CHORD_A)
      await acceptPromise!
      expect(mockChordSvc.delete).toHaveBeenCalledWith('c1')
    })

    it('shows error toast when delete fails', async () => {
      mockChordSvc.delete.mockRejectedValue(new Error('del failed'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(CHORD_A)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('chordMetaChips', () => {
    it('includes fingerings-count and CAGED-coverage chips', () => {
      const chips = comp.chordMetaChips(CHORD_A)
      expect(chips).toContainEqual({ label: '2 digitaciones' })
      expect(chips).toContainEqual({ label: '1/5 CAGED' })
    })

    it('reports 0/5 CAGED for a chord with no fingerings', () => {
      const chips = comp.chordMetaChips(CHORD_B)
      expect(chips).toContainEqual({ label: '0 digitaciones' })
      expect(chips).toContainEqual({ label: '0/5 CAGED' })
    })
  })

  describe('onCagedToggleRowClick', () => {
    it('toggles cagedIncompleteOnly when the click target is outside the toggle switch', () => {
      const target = document.createElement('span')
      comp.onCagedToggleRowClick({ target } as unknown as MouseEvent)
      expect(comp.cagedIncompleteOnly()).toBe(true)
    })

    it('does not toggle when the click target is inside the p-toggleswitch itself', () => {
      const toggleSwitch = document.createElement('p-toggleswitch')
      const inner = document.createElement('span')
      toggleSwitch.appendChild(inner)
      comp.onCagedToggleRowClick({ target: inner } as unknown as MouseEvent)
      expect(comp.cagedIncompleteOnly()).toBe(false)
    })
  })

  describe('hasActiveFilters', () => {
    it('is true when cagedIncompleteOnly is set, even with no other filters active', () => {
      comp.cagedIncompleteOnly.set(true)
      expect(comp.hasActiveFilters()).toBe(true)
    })
  })

  describe('viewMode', () => {
    it('starts in list mode', () => {
      expect(comp.viewMode()).toBe('list')
    })

    it('switches to grid mode', () => {
      comp.viewMode.set('grid')
      expect(comp.viewMode()).toBe('grid')
    })
  })
})
