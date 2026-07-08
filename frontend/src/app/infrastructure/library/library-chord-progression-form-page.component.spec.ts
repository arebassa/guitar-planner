import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryChordProgressionFormPageComponent } from './library-chord-progression-form-page.component'
import { ChordProgressionService } from '../../application/chord-progression.service'
import type { ChordProgression } from '../../domain/chord-progression'

const PROGRESSION: ChordProgression = {
  id: 'cp-1',
  name: 'I-IV-V',
  chords: [
    { chordId: 'c1', fingeringId: null },
    { chordId: 'c2', fingeringId: null },
  ],
  key: 'C',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

function makeRoute(id: string | null) {
  return {
    snapshot: { paramMap: { get: vi.fn().mockReturnValue(id) }, data: { viewOnly: false } },
  }
}

describe('LibraryChordProgressionFormPageComponent', () => {
  let comp: LibraryChordProgressionFormPageComponent
  let mockSvc: {
    getById: Mock<() => Promise<ChordProgression>>
    create: Mock<() => Promise<ChordProgression>>
    update: Mock<() => Promise<ChordProgression>>
  }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockMsgSvc: { add: Mock }

  function setup(routeId: string | null) {
    TestBed.configureTestingModule({
      providers: [
        { provide: ChordProgressionService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: makeRoute(routeId) },
        { provide: MessageService, useValue: mockMsgSvc },
        { provide: TranslateService, useValue: { instant: vi.fn((k: string) => k) } },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new LibraryChordProgressionFormPageComponent())
  }

  beforeEach(() => {
    mockSvc = {
      getById: vi.fn<() => Promise<ChordProgression>>().mockResolvedValue(PROGRESSION),
      create: vi.fn<() => Promise<ChordProgression>>().mockResolvedValue(PROGRESSION),
      update: vi.fn<() => Promise<ChordProgression>>().mockResolvedValue(PROGRESSION),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockMsgSvc = { add: vi.fn() }
  })

  describe('ngOnInit — create mode (no id)', () => {
    it('does NOT call getById', async () => {
      comp = setup(null)
      await comp.ngOnInit()
      expect(mockSvc.getById).not.toHaveBeenCalled()
    })

    it('stays in create mode (isEditMode false)', async () => {
      comp = setup(null)
      await comp.ngOnInit()
      expect(comp.isEditMode()).toBe(false)
    })
  })

  describe('ngOnInit — edit mode (with id)', () => {
    beforeEach(() => {
      comp = setup('cp-1')
    })

    it('calls getById with the route id', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getById).toHaveBeenCalledWith('cp-1')
    })

    it('sets progression and populates the form', async () => {
      await comp.ngOnInit()
      expect(comp.progression()).toEqual(PROGRESSION)
      expect(comp.form.controls.name.value).toBe('I-IV-V')
    })

    it('sets isEditMode to true', async () => {
      await comp.ngOnInit()
      expect(comp.isEditMode()).toBe(true)
    })

    it('shows error toast when getById fails', async () => {
      mockSvc.getById.mockRejectedValue(new Error('not found'))
      await comp.ngOnInit()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onSave — create', () => {
    beforeEach(() => {
      comp = setup(null)
    })

    it('calls service.create when progression is null', async () => {
      comp.form.controls.name.setValue('New Progression')
      comp.form.controls.chords.setValue([
        { chordId: 'c1', fingeringId: null },
        { chordId: 'c2', fingeringId: null },
      ])
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.create).toHaveBeenCalled()
      expect(mockSvc.update).not.toHaveBeenCalled()
    })

    it('navigates to /library/chord-progressions after creating', async () => {
      comp.form.controls.name.setValue('New Progression')
      comp.form.controls.chords.setValue([
        { chordId: 'c1', fingeringId: null },
        { chordId: 'c2', fingeringId: null },
      ])
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chord-progressions'])
    })

    it('does NOT call service when form is invalid (no name)', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('shows error toast when create fails', async () => {
      mockSvc.create.mockRejectedValue(new Error('error'))
      comp.form.controls.name.setValue('New Progression')
      comp.form.controls.chords.setValue([
        { chordId: 'c1', fingeringId: null },
        { chordId: 'c2', fingeringId: null },
      ])
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onSave — update', () => {
    beforeEach(async () => {
      comp = setup('cp-1')
      await comp.ngOnInit()
    })

    it('calls service.update with progression id', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.update).toHaveBeenCalledWith('cp-1', expect.any(Object))
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('navigates after updating', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/chord-progressions'])
    })
  })
})
