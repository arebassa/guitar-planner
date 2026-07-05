import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryStrummingPatternFormPageComponent } from './library-strumming-pattern-form-page.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

const PATTERN: StrummingPattern = {
  id: 'sp-1',
  name: 'Rock 1',
  timeSignature: '4/4',
  subdivision: 'sixteenth',
  bars: 2,
  generationMode: 'fixed',
  pattern: [],
  randomConstraints: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

function makeRoute(id: string | null, viewOnly = false) {
  return { snapshot: { paramMap: { get: jest.fn().mockReturnValue(id) }, data: { viewOnly } } }
}

describe('LibraryStrummingPatternFormPageComponent', () => {
  let comp: LibraryStrummingPatternFormPageComponent
  let mockSvc: {
    getAll: jest.Mock<() => Promise<StrummingPattern[]>>
    getById: jest.Mock<() => Promise<StrummingPattern>>
    create: jest.Mock<() => Promise<StrummingPattern>>
    update: jest.Mock<() => Promise<StrummingPattern>>
  }
  let mockRouter: { navigate: jest.Mock<() => Promise<boolean>> }
  let mockMsgSvc: { add: jest.Mock }

  function setup(routeId: string | null) {
    TestBed.configureTestingModule({
      providers: [
        { provide: StrummingPatternService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: makeRoute(routeId) },
        { provide: MessageService, useValue: mockMsgSvc },
        {
          provide: TranslateService,
          useValue: { instant: jest.fn<(k: string) => string>((k) => k) },
        },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new LibraryStrummingPatternFormPageComponent())
  }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn(),
      getById: jest.fn<() => Promise<StrummingPattern>>().mockResolvedValue(PATTERN),
      create: jest.fn<() => Promise<StrummingPattern>>().mockResolvedValue(PATTERN),
      update: jest.fn<() => Promise<StrummingPattern>>().mockResolvedValue(PATTERN),
    }
    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockMsgSvc = { add: jest.fn() }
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
      comp = setup('sp-1')
    })

    it('calls getById with the route id', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getById).toHaveBeenCalledWith('sp-1')
    })

    it('sets pattern and populates the form', async () => {
      await comp.ngOnInit()
      expect(comp.pattern()).toEqual(PATTERN)
      expect(comp.form.controls.name.value).toBe('Rock 1')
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

    it('calls service.create when pattern is null', async () => {
      comp.form.controls.name.setValue('New Pattern')
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.create).toHaveBeenCalled()
      expect(mockSvc.update).not.toHaveBeenCalled()
    })

    it('navigates to /library/strumming-patterns after creating', async () => {
      comp.form.controls.name.setValue('New Pattern')
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/strumming-patterns'])
    })

    it('does NOT call service when form is invalid (no name)', async () => {
      // name is empty by default — form is invalid
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('shows error toast when create fails', async () => {
      mockSvc.create.mockRejectedValue(new Error('error'))
      comp.form.controls.name.setValue('New Pattern')
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onSave — update', () => {
    beforeEach(async () => {
      comp = setup('sp-1')
      await comp.ngOnInit()
    })

    it('calls service.update with pattern id', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.update).toHaveBeenCalledWith('sp-1', expect.any(Object))
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('navigates after updating', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/strumming-patterns'])
    })
  })
})
