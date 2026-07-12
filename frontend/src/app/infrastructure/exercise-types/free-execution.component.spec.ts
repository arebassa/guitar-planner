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

  it('renders no interactive content — finishing is triggered from the shared shell', () => {
    const buttons = fixture.nativeElement.querySelectorAll('p-button')
    expect(buttons.length).toBe(0)
  })

  it('emits completed(null) — not auto-evaluatable — when finish() is called', () => {
    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })
})
