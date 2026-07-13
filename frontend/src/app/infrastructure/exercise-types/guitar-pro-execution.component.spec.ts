import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { GuitarProExecutionComponent } from './guitar-pro-execution.component'
import { DEFAULT_GUITAR_PRO_DISPLAY } from '../../domain/user-settings'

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

  it('defaults displayPrefs to DEFAULT_GUITAR_PRO_DISPLAY when no guitarProDisplay input is given', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.displayPrefs()).toEqual(DEFAULT_GUITAR_PRO_DISPLAY)
  })

  it('initializes displayPrefs from the guitarProDisplay input when provided', async () => {
    TestBed.configureTestingModule({
      imports: [GuitarProExecutionComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(GuitarProExecutionComponent)
    fixture.componentRef.setInput('payload', PAYLOAD_WITHOUT_URL)
    fixture.componentRef.setInput('guitarProDisplay', {
      size: 'compact',
      zoom: 150,
      showChordDiagrams: false,
      heatmapColorScheme: 'cyanRed',
    })
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.displayPrefs()).toEqual({
      size: 'compact',
      zoom: 150,
      showChordDiagrams: false,
      heatmapColorScheme: 'cyanRed',
    })
  })

  it('setSize updates displayPrefs and emits only the changed field via guitarProDisplayChange', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: Record<string, unknown>[] = []
    fixture.componentInstance.guitarProDisplayChange.subscribe((v) => emitted.push(v))

    fixture.componentInstance.setSize('full')

    expect(fixture.componentInstance.displayPrefs().size).toBe('full')
    expect(emitted).toEqual([{ size: 'full' }])
  })

  it('onZoomInput updates displayPrefs live without emitting or persisting', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: Record<string, unknown>[] = []
    fixture.componentInstance.guitarProDisplayChange.subscribe((v) => emitted.push(v))

    fixture.componentInstance.onZoomInput(125)

    expect(fixture.componentInstance.displayPrefs().zoom).toBe(125)
    expect(emitted).toEqual([])
  })

  it('onZoomCommit updates displayPrefs and emits only the changed field', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: Record<string, unknown>[] = []
    fixture.componentInstance.guitarProDisplayChange.subscribe((v) => emitted.push(v))

    fixture.componentInstance.onZoomCommit({ value: 125, originalEvent: new Event('change') })

    expect(fixture.componentInstance.displayPrefs().zoom).toBe(125)
    expect(emitted).toEqual([{ zoom: 125 }])
  })

  it('toggleShowChordDiagrams flips the current value', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.displayPrefs().showChordDiagrams).toBe(true)
    fixture.componentInstance.toggleShowChordDiagrams()
    expect(fixture.componentInstance.displayPrefs().showChordDiagrams).toBe(false)
  })

  it('setHeatmapColorScheme updates displayPrefs and emits only the changed field', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: Record<string, unknown>[] = []
    fixture.componentInstance.guitarProDisplayChange.subscribe((v) => emitted.push(v))

    fixture.componentInstance.setHeatmapColorScheme('categorical')

    expect(fixture.componentInstance.displayPrefs().heatmapColorScheme).toBe('categorical')
    expect(emitted).toEqual([{ heatmapColorScheme: 'categorical' }])
  })

  it('setHeatmapLabelMode updates displayPrefs and emits only the changed field', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: Record<string, unknown>[] = []
    fixture.componentInstance.guitarProDisplayChange.subscribe((v) => emitted.push(v))

    fixture.componentInstance.setHeatmapLabelMode('interval')

    expect(fixture.componentInstance.displayPrefs().heatmapLabelMode).toBe('interval')
    expect(emitted).toEqual([{ heatmapLabelMode: 'interval' }])
  })

  it('setHeatmapRootSource updates displayPrefs and emits only the changed field', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: Record<string, unknown>[] = []
    fixture.componentInstance.guitarProDisplayChange.subscribe((v) => emitted.push(v))

    fixture.componentInstance.setHeatmapRootSource('manual')

    expect(fixture.componentInstance.displayPrefs().heatmapRootSource).toBe('manual')
    expect(emitted).toEqual([{ heatmapRootSource: 'manual' }])
  })

  it('setHeatmapManualRoot updates displayPrefs and emits only the changed field', async () => {
    create(PAYLOAD_WITHOUT_URL)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: Record<string, unknown>[] = []
    fixture.componentInstance.guitarProDisplayChange.subscribe((v) => emitted.push(v))

    fixture.componentInstance.setHeatmapManualRoot('F#')

    expect(fixture.componentInstance.displayPrefs().heatmapManualRoot).toBe('F#')
    expect(emitted).toEqual([{ heatmapManualRoot: 'F#' }])
  })
})
