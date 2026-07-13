import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { GuitarProExecutionComponent } from './guitar-pro-execution.component'

const PAYLOAD_WITHOUT_URL = {
  version: 1,
  filePath: '/uploads/exercises/ex-1/song.gp5',
  originalFilename: 'song.gp5',
  trackIndex: 0,
  artist: null,
}

describe('GuitarProExecutionComponent', () => {
  let fixture: ComponentFixture<GuitarProExecutionComponent>

  function create(payload: Record<string, unknown>) {
    TestBed.configureTestingModule({
      imports: [GuitarProExecutionComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(GuitarProExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('sets loadError when the payload has no computed url (file never uploaded)', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.loadError()).toBe(true)
    expect(fixture.componentInstance.ready()).toBe(false)
  })

  it('emits completed(null) when finishing — not auto-evaluatable', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })
})
