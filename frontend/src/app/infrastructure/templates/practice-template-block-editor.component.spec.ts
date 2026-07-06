import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import {
  PracticeTemplateBlockEditorComponent,
  type TemplateBlockDraft,
} from './practice-template-block-editor.component'

@Component({
  standalone: true,
  imports: [PracticeTemplateBlockEditorComponent],
  template: `
    <app-practice-template-block-editor
      [blocks]="blocks"
      [categoryOptions]="categoryOptions"
      [hasTotalDuration]="true"
      [percentageOk]="false"
      formattedTotalPercent="80"
      [percentBlockCount]="1"
      [distributionStep]="distributionStep"
      distributionError="template.distribution.error_step_too_large"
      (distributionStepChange)="distributionStep = $event"
      (blockModeChange)="modeChange = $event"
      (durationPercentChange)="percentChange = $event"
      (addBlock)="added = true"
    />
  `,
})
class HostComponent {
  blocks: TemplateBlockDraft[] = [
    {
      mode: 'category',
      categoryId: 'cat-1',
      exerciseId: null,
      exerciseName: null,
      durationMode: 'percent',
      durationPercent: 80,
      durationSeconds: null,
      minExercises: 1,
      maxExercises: 5,
      inheritSubcategories: true,
      order: 1,
    },
  ]
  categoryOptions = [{ value: 'cat-1', label: 'Technique' }]
  distributionStep = 5
  added = false
  modeChange: { block: TemplateBlockDraft; mode: string } | null = null
  percentChange: { block: TemplateBlockDraft; value: number | null } | null = null
}

describe('PracticeTemplateBlockEditorComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('renders the block editor status and rows', () => {
    expect(fixture.nativeElement.textContent).toContain('template.blocks')
    expect(fixture.nativeElement.textContent).toContain('template.total_percent')
    expect(fixture.nativeElement.textContent).toContain(
      'template.distribution.error_step_too_large',
    )
  })

  it('emits editor actions to the page', () => {
    const modeButtons = fixture.nativeElement.querySelectorAll(
      '.block-mode-toggle button',
    ) as NodeListOf<HTMLButtonElement>
    const addButton = fixture.nativeElement.querySelector(
      '.add-block-row button',
    ) as HTMLButtonElement

    modeButtons[0].click()
    addButton.click()
    fixture.detectChanges()

    expect(fixture.componentInstance.modeChange?.mode).toBe('category')
    expect(fixture.componentInstance.added).toBe(true)
  })
})
