import {
  Component,
  EventEmitter,
  Injector,
  Input,
  OnInit,
  Output,
  computed,
  inject,
} from '@angular/core'
import { NgClass } from '@angular/common'
import { toSignal } from '@angular/core/rxjs-interop'
import { ReactiveFormsModule, type FormGroup } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { FloatLabel } from 'primeng/floatlabel'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { SelectButton } from 'primeng/selectbutton'
import { map, startWith } from 'rxjs'
import {
  TIME_SIGNATURE_OPTIONS,
  SUBDIVISION_OPTIONS,
  GENERATION_MODE_OPTIONS,
  STROKE_LEGEND,
  cellsPerBar,
  computeGridCells,
  toggleCell,
  strokeIcon,
  type GridCell,
  createStrummingPatternFormControls,
} from './strumming-pattern-form.utils'
import type { PatternCell } from '../../domain/strumming-pattern'

@Component({
  selector: 'app-strumming-pattern-form',
  standalone: true,
  imports: [
    NgClass,
    ReactiveFormsModule,
    TranslatePipe,
    FloatLabel,
    InputText,
    InputNumber,
    SelectButton,
  ],
  styles: [
    `
      .strumming-pattern-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .fields-compact-row {
        display: grid;
        grid-template-columns: auto auto auto;
        gap: 16px;
        align-items: end;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .field label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      .pattern-grid-wrap {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .pattern-grid {
        display: grid;
        gap: 4px;
      }
      .grid-cell {
        min-height: 56px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        background: var(--surface-ground);
        gap: 2px;
        padding: 2px;
      }
      .grid-cell:hover:not(.grid-cell--readonly) {
        border-color: var(--primary-color);
        background: var(--surface-hover);
      }
      .grid-cell--readonly {
        cursor: default;
        opacity: 0.85;
      }
      .grid-cell--beat-start {
        border-left: 2px solid var(--primary-color);
      }
      .grid-cell--active {
        background: color-mix(in srgb, var(--primary-color) 12%, transparent);
      }
      .beat-label {
        font-size: 10px;
        color: var(--text-color-secondary);
      }
      .stroke-icon {
        font-size: 18px;
        font-weight: bold;
      }
      .stroke-down,
      .stroke-accent_down {
        color: var(--primary-color);
      }
      .stroke-up,
      .stroke-accent_up {
        color: var(--success-color);
      }
      .stroke-muted {
        color: var(--text-color-secondary);
      }
      .pattern-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
      }
      .legend-item {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
      @media (max-width: 767px) {
        .fields-compact-row {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <div class="strumming-pattern-form">
      <p-floatlabel>
        <input
          pInputText
          id="field-pattern-name"
          [formControl]="ctrl('name')"
          (blur)="touched.emit()"
          style="width: 100%"
        />
        <label for="field-pattern-name">{{
          'library.strumming_pattern.field.name' | translate
        }}</label>
      </p-floatlabel>

      <div class="fields-compact-row">
        <div class="field">
          <label for="field-time-signature">{{
            'exercise.strumming.time_signature' | translate
          }}</label>
          <p-selectbutton
            id="field-time-signature"
            [options]="timeSignatureOptions"
            [formControl]="ctrl('timeSignature')"
          />
        </div>
        <div class="field">
          <label for="field-subdivision">{{ 'exercise.strumming.subdivision' | translate }}</label>
          <p-selectbutton
            id="field-subdivision"
            [options]="subdivisionOptions"
            [formControl]="ctrl('subdivision')"
          />
        </div>
        <div class="field">
          <label for="field-bars">{{ 'exercise.strumming.bars' | translate }}</label>
          <p-inputnumber
            id="field-bars"
            [formControl]="ctrl('bars')"
            [min]="1"
            [max]="8"
            [showButtons]="true"
            [step]="1"
          />
        </div>
      </div>

      <div class="field">
        <label for="field-generation-mode">{{
          'exercise.strumming.generation_mode' | translate
        }}</label>
        <p-selectbutton
          id="field-generation-mode"
          [options]="generationModeOptions"
          [formControl]="ctrl('generationMode')"
        >
          <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
        </p-selectbutton>
      </div>

      @if (formValue().generationMode === 'fixed') {
        <div class="pattern-grid-wrap">
          <div
            class="pattern-grid"
            [style.grid-template-columns]="'repeat(' + gridColCount() + ', minmax(0, 1fr))'"
          >
            @for (cell of gridCells(); track cell.index) {
              <button
                type="button"
                class="grid-cell"
                [class.grid-cell--beat-start]="cell.isBeatStart"
                [class.grid-cell--active]="cell.stroke !== null"
                [class.grid-cell--readonly]="readonly"
                [ngClass]="'stroke-' + (cell.stroke ?? 'rest')"
                [disabled]="readonly"
                (click)="!readonly && onToggleCell(cell.index)"
              >
                <span class="beat-label">{{ cell.beatLabel }}</span>
                <span class="stroke-icon">{{ strokeIcon(cell.stroke) }}</span>
              </button>
            }
          </div>
          <div class="pattern-legend">
            @for (entry of strokeLegend; track entry.stroke) {
              <span class="legend-item">
                <span class="stroke-icon">{{ entry.icon }}</span>
                <span>{{ entry.labelKey | translate }}</span>
              </span>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class StrummingPatternFormComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createStrummingPatternFormControls>>
  @Input() readonly = false
  @Output() touched = new EventEmitter<void>()

  private readonly injector = inject(Injector)

  readonly timeSignatureOptions = TIME_SIGNATURE_OPTIONS
  readonly subdivisionOptions = SUBDIVISION_OPTIONS
  readonly generationModeOptions = GENERATION_MODE_OPTIONS
  readonly strokeLegend = STROKE_LEGEND
  readonly strokeIcon = strokeIcon

  formValue!: ReturnType<typeof toSignal<ReturnType<typeof this.form.getRawValue>>>

  readonly gridColCount = computed(() => {
    const v = this.formValue?.()
    if (!v) return 16
    return cellsPerBar(v.timeSignature, v.subdivision)
  })

  readonly gridCells = computed<GridCell[]>(() => {
    const v = this.formValue?.()
    if (!v) return []
    return computeGridCells(v.timeSignature, v.subdivision, v.bars, v.pattern)
  })

  ngOnInit(): void {
    this.formValue = toSignal(
      this.form.valueChanges.pipe(
        startWith(null),
        map(() => this.form.getRawValue()),
      ),
      { injector: this.injector },
    ) as ReturnType<typeof toSignal<ReturnType<typeof this.form.getRawValue>>>
  }

  ctrl<K extends keyof ReturnType<typeof createStrummingPatternFormControls>>(
    name: K,
  ): ReturnType<typeof createStrummingPatternFormControls>[K] {
    return this.form.controls[name]
  }

  onToggleCell(index: number): void {
    const current = this.ctrl('pattern').value as PatternCell[]
    this.ctrl('pattern').setValue(toggleCell(index, current))
    this.touched.emit()
  }
}
