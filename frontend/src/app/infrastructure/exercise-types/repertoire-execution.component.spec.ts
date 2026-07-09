import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { RepertoireExecutionComponent } from './repertoire-execution.component'
import { CatalogService, type CatalogEntry } from '../../application/catalog.service'

const STATUS_CATALOG: CatalogEntry[] = [
  { key: 'reading', i18nKey: 'catalog.repertoire_status.reading', sortOrder: 1 },
  { key: 'memorization', i18nKey: 'catalog.repertoire_status.memorization', sortOrder: 2 },
]

describe('RepertoireExecutionComponent', () => {
  let fixture: ComponentFixture<RepertoireExecutionComponent>
  let catalogSvc: { getValues: Mock<() => Promise<CatalogEntry[]>> }

  function create(payload: Record<string, unknown>) {
    catalogSvc = {
      getValues: vi.fn<() => Promise<CatalogEntry[]>>().mockResolvedValue(STATUS_CATALOG),
    }
    TestBed.configureTestingModule({
      imports: [RepertoireExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: CatalogService, useValue: catalogSvc },
      ],
    })
    fixture = TestBed.createComponent(RepertoireExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  it('shows title, artist and section from the payload', () => {
    create({
      version: 1,
      title: 'Recuerdos de la Alhambra',
      artist: 'Tárrega',
      section: 'Sección A',
    })

    expect(fixture.componentInstance.title).toBe('Recuerdos de la Alhambra')
    expect(fixture.componentInstance.artist).toBe('Tárrega')
    expect(fixture.componentInstance.section).toBe('Sección A')
  })

  it('resolves the status label from the repertoire_status catalog', async () => {
    create({ version: 1, title: 'Test', status: 'memorization' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(catalogSvc.getValues).toHaveBeenCalledWith('repertoire_status')
    expect(fixture.componentInstance.statusI18nKey()).toBe('catalog.repertoire_status.memorization')
  })

  it('leaves the status unresolved when the payload has no status', async () => {
    create({ version: 1, title: 'Test' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(catalogSvc.getValues).not.toHaveBeenCalled()
    expect(fixture.componentInstance.statusI18nKey()).toBeNull()
  })

  it('computes BPM progress only when both current and target are set', () => {
    create({ version: 1, title: 'Test', currentBpm: 60, targetBpm: 120 })
    expect(fixture.componentInstance.bpmProgress()).toBe(50)
  })

  it('does not compute BPM progress when the target is missing', () => {
    create({ version: 1, title: 'Test', currentBpm: 60 })
    expect(fixture.componentInstance.bpmProgress()).toBeNull()
  })

  it('emits completed(null) — not auto-evaluatable — when the finish button is clicked', () => {
    create({ version: 1, title: 'Test' })
    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.onFinish()

    expect(emitted).toEqual([null])
  })
})
