import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { ExerciseNewPageComponent } from './exercise-new-page.component'

function makeRoute(type: string | null) {
  return { snapshot: { paramMap: { get: jest.fn().mockReturnValue(type) } } }
}

describe('ExerciseNewPageComponent', () => {
  let comp: ExerciseNewPageComponent

  function setup(type: string | null) {
    TestBed.configureTestingModule({
      providers: [{ provide: ActivatedRoute, useValue: makeRoute(type) }],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new ExerciseNewPageComponent())
  }

  describe('ngOnInit', () => {
    it('sets exerciseType from the route param', () => {
      comp = setup('free')
      comp.ngOnInit()
      expect(comp.exerciseType()).toBe('free')
    })

    it('sets exerciseType to empty string when param is null', () => {
      comp = setup(null)
      comp.ngOnInit()
      expect(comp.exerciseType()).toBe('')
    })

    it('passes through any route type string unchanged', () => {
      comp = setup('chord_changes')
      comp.ngOnInit()
      expect(comp.exerciseType()).toBe('chord_changes')
    })
  })
})
