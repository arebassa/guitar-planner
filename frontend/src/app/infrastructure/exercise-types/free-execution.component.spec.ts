import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { FreeExecutionComponent } from './free-execution.component'

describe('FreeExecutionComponent', () => {
  let fixture: ComponentFixture<FreeExecutionComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [FreeExecutionComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(FreeExecutionComponent)
    fixture.componentRef.setInput('payload', { version: 1 })
    fixture.detectChanges()
  })

  it('renders no interactive content beyond the finish button', () => {
    const buttons = fixture.nativeElement.querySelectorAll('p-button')
    expect(buttons.length).toBe(1)
  })

  it('emits completed(null) — not auto-evaluatable — when the finish button is clicked', () => {
    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.onFinish()

    expect(emitted).toEqual([null])
  })
})
