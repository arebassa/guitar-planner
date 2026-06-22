import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { TemplatesPageComponent } from './templates-page.component'
import { TemplateService } from '../../application/template.service'
import type { PracticeTemplate } from '../../domain/template'

const TPL: PracticeTemplate = {
  id: 'tpl-1',
  name: 'Morning Routine',
  totalDurationMinutes: 30,
  blocks: [],
  archived: false,
  restBetweenExercises: false,
  restDurationSeconds: 30,
  longRestEveryNExercises: null,
}

const SAVE_INPUT = {
  name: 'Morning Routine',
  totalDurationMinutes: 30,
  blocks: [],
}

describe('TemplatesPageComponent', () => {
  let comp: TemplatesPageComponent
  let mockSvc: {
    getAll: jest.Mock
    create: jest.Mock
    update: jest.Mock
    duplicate: jest.Mock
    archive: jest.Mock
  }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<PracticeTemplate[]>>().mockResolvedValue([TPL]),
      create: jest.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
      update: jest.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
      duplicate: jest.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
      archive: jest.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
    }

    TestBed.configureTestingModule({
      providers: [{ provide: TemplateService, useValue: mockSvc }],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new TemplatesPageComponent())
  })

  describe('ngOnInit', () => {
    it('calls getAll(false) and populates templates', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalledWith(false)
      expect(comp.templates().length).toBe(1)
    })
  })

  describe('onSave — create', () => {
    it('calls templateSvc.create when not editing', async () => {
      await comp.onSave(SAVE_INPUT as any)
      expect(mockSvc.create).toHaveBeenCalledWith(SAVE_INPUT)
      expect(mockSvc.update).not.toHaveBeenCalled()
    })

    it('hides the form after creating', async () => {
      comp.showForm.set(true)
      await comp.onSave(SAVE_INPUT as any)
      expect(comp.showForm()).toBe(false)
    })

    it('refreshes the list after creating', async () => {
      await comp.onSave(SAVE_INPUT as any)
      // getAll called once during onSave (load)
      expect(mockSvc.getAll).toHaveBeenCalled()
    })
  })

  describe('onSave — update', () => {
    beforeEach(() => {
      comp.templateBeingEdited.set(TPL)
    })

    it('calls templateSvc.update with the editing id', async () => {
      await comp.onSave(SAVE_INPUT as any)
      expect(mockSvc.update).toHaveBeenCalledWith('tpl-1', SAVE_INPUT)
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('clears templateBeingEdited after updating', async () => {
      await comp.onSave(SAVE_INPUT as any)
      expect(comp.templateBeingEdited()).toBeNull()
    })
  })

  describe('onDuplicate', () => {
    it('calls duplicate and refreshes the list', async () => {
      await comp.onDuplicate('tpl-1')
      expect(mockSvc.duplicate).toHaveBeenCalledWith('tpl-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
    })
  })

  describe('onArchive', () => {
    it('calls archive and refreshes the list', async () => {
      await comp.onArchive('tpl-1')
      expect(mockSvc.archive).toHaveBeenCalledWith('tpl-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
    })
  })

  describe('toggleOrCancelForm', () => {
    it('sets showForm to true when neither form nor editing is active', () => {
      comp.showForm.set(false)
      comp.templateBeingEdited.set(null)
      comp.toggleOrCancelForm()
      expect(comp.showForm()).toBe(true)
    })

    it('cancels the form when showForm is true', () => {
      comp.showForm.set(true)
      comp.toggleOrCancelForm()
      expect(comp.showForm()).toBe(false)
    })

    it('cancels the edit when templateBeingEdited is set', () => {
      comp.templateBeingEdited.set(TPL)
      comp.toggleOrCancelForm()
      expect(comp.templateBeingEdited()).toBeNull()
    })
  })

  describe('toggleArchived', () => {
    it('reloads templates with the new archived state', async () => {
      comp.showArchivedVal = true
      await comp.toggleArchived()
      expect(mockSvc.getAll).toHaveBeenCalledWith(true)
    })
  })
})
