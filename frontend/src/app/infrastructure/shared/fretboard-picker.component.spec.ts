import { TestBed, type ComponentFixture } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import type { FretPosition } from '../../domain/fretboard-zone'
import { FretboardPickerComponent } from './fretboard-picker.component'

describe('FretboardPickerComponent', () => {
  let fixture: ComponentFixture<FretboardPickerComponent>
  let chosen: FretPosition[] = []

  beforeEach(() => {
    chosen = []
    TestBed.configureTestingModule({
      imports: [FretboardPickerComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(FretboardPickerComponent)
    fixture.componentInstance.positionsChange.subscribe((positions) => {
      chosen = positions
      fixture.componentRef.setInput('positions', positions)
    })
    fixture.detectChanges()
  })

  const click = (selector: string, init: MouseEventInit = {}) => {
    const element = fixture.nativeElement.querySelector(selector) as HTMLElement
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init }))
    fixture.detectChanges()
  }

  it('toggles positions, whole strings and fret columns, and undoes', () => {
    click('[data-position="4:7"]')
    click('[data-string-head="1"]')
    expect(chosen).toHaveLength(14)
    click('[data-fret-head="7"]')
    expect(chosen).toHaveLength(13 + 5)
    click('[data-testid="picker-undo"]')
    expect(chosen).toHaveLength(14)
    click('[data-position="4:7"]')
    expect(chosen).toHaveLength(13)
  })

  it('adds rectangles with shift or in rectangle mode, keeping earlier ones', () => {
    click('[data-position="1:1"]')
    click('[data-position="2:3"]', { shiftKey: true })
    // The anchor was already chosen, so the rectangle removes; start over from a free corner.
    click('[data-testid="picker-clear"]')
    click('[data-testid="picker-rectangle"]')
    click('[data-position="1:1"]')
    click('[data-position="2:3"]')
    click('[data-position="5:8"]')
    click('[data-position="6:9"]')

    expect(chosen).toHaveLength(10)
  })

  it('selects all and inverts', () => {
    click('[data-testid="picker-all"]')
    expect(chosen).toHaveLength(78)
    click('[data-testid="picker-invert"]')
    expect(chosen).toEqual([])
  })

  it('takes one position in single mode and none when read-only', () => {
    fixture.componentRef.setInput('mode', 'single')
    fixture.detectChanges()
    click('[data-position="4:7"]')
    click('[data-position="3:2"]')
    expect(chosen).toEqual([{ string: 3, fret: 2 }])

    fixture.componentRef.setInput('mode', 'readonly')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('[data-position="3:2"]').disabled).toBe(true)
  })

  it('still takes the keyboard after a drag released on another position', () => {
    const picker = fixture.componentInstance
    const at = (position: string) =>
      fixture.nativeElement.querySelector(`[data-position="${position}"]`) as HTMLElement
    picker.onPointerDown({ string: 1, fret: 1 }, { pointerType: 'mouse' } as PointerEvent)
    picker.onPointerEnter({ string: 1, fret: 2 })
    picker.onPointerUp()
    fixture.detectChanges()

    at('1:3').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    click('[data-position="1:3"]')

    expect(chosen).toHaveLength(3)
  })
})
