import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject,
  signal,
} from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { TranslateService, TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import { RichTextEditorComponent } from '../shared/rich-text-editor.component'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import { ConfigOverridesComponent } from '../shared/config-overrides.component'
import { FretboardZoneEditorComponent } from '../shared/fretboard-zone-editor.component'
import { OverridableTypeService } from '../../application/overridable-type.service'
import {
  overridesConflict,
  type OverrideField,
  type Overrides,
} from '../../domain/config-overrides'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import type { CreateVariationInput, Variation } from '../../domain/variation'
import type { MetronomePreset } from '../../domain/metronome-preset'

/** One object, so that the preview is not asked again on every change detection. */
const NO_OVERRIDES: Overrides = {}

@Component({
  selector: 'app-variation-form',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Select,
    Button,
    Tooltip,
    ValidationSummaryComponent,
    RichTextEditorComponent,
    ConfigOverridesComponent,
    FretboardZoneEditorComponent,
  ],
  styles: [
    `
      .vform {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px 0;
      }
      .vform-title {
        font-size: 1rem;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 4px 0;
      }
      .row2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      .row3 {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 12px;
      }
      .form-actions {
        display: flex;
        gap: 8px;
        padding-top: 8px;
      }
    `,
  ],
  template: `
    <form class="vform" (ngSubmit)="submit()">
      <h4 class="vform-title">
        {{ (variationToEdit ? 'variation.edit' : 'variation.add') | translate }}
      </h4>
      <div class="field">
        <label>{{ 'variation.name' | translate }}</label>
        <input pInputText [(ngModel)]="name" name="name" id="field-var-name" required />
      </div>
      <div class="field">
        <label>{{ 'variation.description' | translate }}</label>
        <app-rich-text-editor [(ngModel)]="description" name="description" height="110px" />
      </div>
      <div class="row3">
        <div class="field">
          <label>{{ 'variation.difficulty' | translate }} (1–5)</label>
          <p-inputnumber
            [(ngModel)]="difficulty"
            name="difficulty"
            [min]="1"
            [max]="5"
            [placeholder]="'variation.inherit' | translate"
          />
        </div>
        <div class="field">
          <label>{{ 'variation.bpm' | translate }}</label>
          <p-inputnumber
            [(ngModel)]="bpm"
            name="bpm"
            [showButtons]="true"
            buttonLayout="horizontal"
            [step]="5"
            [min]="20"
            incrementButtonIcon="pi pi-plus"
            decrementButtonIcon="pi pi-minus"
            [placeholder]="'variation.inherit' | translate"
          />
        </div>
        <div class="field">
          <label for="field-var-metronome-preset">{{
            'exercise.field.metronome_preset' | translate
          }}</label>
          <p-select
            id="field-var-metronome-preset"
            [options]="metronomePresets()"
            [(ngModel)]="metronomePresetId"
            name="metronomePresetId"
            optionLabel="name"
            optionValue="id"
            [showClear]="true"
            [placeholder]="'variation.inherit' | translate"
            styleClass="w-full"
          />
        </div>
      </div>
      <div class="row2">
        <div class="field">
          <label>{{ 'variation.key' | translate }}</label>
          <input pInputText [(ngModel)]="key" name="key" />
        </div>
        <div class="field">
          <label>{{ 'variation.pattern' | translate }}</label>
          <input pInputText [(ngModel)]="pattern" name="pattern" />
        </div>
      </div>
      @if (takesStrummingPattern()) {
        <div class="field">
          <label for="field-var-strumming-pattern">{{
            'variation.strumming_pattern' | translate
          }}</label>
          <p-select
            inputId="field-var-strumming-pattern"
            [options]="strummingPatterns()"
            [(ngModel)]="strummingPatternId"
            name="strummingPatternId"
            optionLabel="name"
            optionValue="id"
            [filter]="true"
            filterBy="name"
            [showClear]="true"
            [placeholder]="'variation.inherit' | translate"
            styleClass="w-full"
          />
        </div>
      }
      <div class="field">
        <label>{{ 'variation.fingering' | translate }}</label>
        <input pInputText [(ngModel)]="fingering" name="fingering" />
      </div>
      <div class="field">
        <label>{{ 'variation.notes' | translate }}</label>
        <app-rich-text-editor [(ngModel)]="notes" name="notes" height="110px" />
      </div>
      @if (fretboardDrillId(); as drillId) {
        <app-fretboard-zone-editor
          [drillId]="drillId"
          [exerciseOverrides]="exerciseOverrides()"
          [value]="overrides()"
          (valueChange)="overrides.set($event)"
          (validChange)="zoneValid.set($event)"
        />
      }
      @if (inherited(); as base) {
        <app-config-overrides
          [fields]="overrideFields()"
          [inherited]="base"
          [value]="overrides()"
          (valueChange)="overrides.set($event)"
        />
      }
      <app-validation-summary [items]="pendingValidations" />
      <div class="form-actions">
        <span [pTooltip]="firstValidationMsg" tooltipPosition="top">
          <p-button
            type="submit"
            [label]="'variation.save' | translate"
            [disabled]="!name.trim() || !!conflict() || !zoneValid()"
          />
        </span>
        <p-button
          type="button"
          [label]="'variation.cancel' | translate"
          severity="secondary"
          [outlined]="true"
          (onClick)="cancelled.emit()"
        />
      </div>
    </form>
  `,
})
export class VariationFormComponent implements OnInit {
  @Input() variationToEdit: Variation | null = null
  @Input() exerciseType: string | null = null
  /** The Exercise's own payload: what a Variation inherits from (ADR-0080). */
  @Input() exercisePayload: Record<string, unknown> | null = null
  @Output() saved = new EventEmitter<CreateVariationInput>()
  @Output() cancelled = new EventEmitter<void>()

  @ViewChild(NgForm) protected ngForm?: NgForm
  private readonly t = inject(TranslateService)
  private readonly metronomePresetService = inject(MetronomePresetService)
  readonly metronomePresets = signal<MetronomePreset[]>([])
  private readonly strummingPatternService = inject(StrummingPatternService)
  readonly strummingPatterns = signal<StrummingPattern[]>([])

  private readonly overridableTypes = inject(OverridableTypeService)
  readonly overrideFields = signal<OverrideField[]>([])
  /** `null` while unknown, or for types that take no overrides. */
  readonly inherited = signal<Overrides | null>(null)
  readonly overrides = signal<Overrides>({})

  readonly zoneValid = signal(true)

  fretboardDrillId(): string | null {
    if (this.exerciseType !== 'fretboard_notes') return null
    return (this.exercisePayload?.['fretboardDrillId'] as string | undefined) ?? null
  }

  exerciseOverrides(): Overrides {
    return (this.exercisePayload?.['overrides'] as Overrides | undefined) ?? NO_OVERRIDES
  }

  conflict(): string | null {
    const base = this.inherited()
    return base ? overridesConflict(base, this.overrides()) : null
  }

  get pendingValidations(): ValidationItem[] {
    const shouldShow = (this.ngForm?.dirty ?? false) || !!this.variationToEdit
    if (!shouldShow) return []
    const items: ValidationItem[] = []
    if (!this.name.trim())
      items.push({
        key: 'validation.variation.name_required',
        fieldId: 'field-var-name',
      })
    const conflict = this.conflict()
    if (conflict) items.push({ key: conflict, fieldId: 'field-var-name' })
    return items
  }

  get firstValidationMsg(): string | undefined {
    const key = this.pendingValidations[0]?.key
    return key ? this.t.instant(key) : undefined
  }

  name = ''
  description = ''
  difficulty: number | null = null
  bpm: number | null = null
  key = ''
  pattern = ''
  fingering = ''
  notes = ''
  metronomePresetId: string | null = null
  strummingPatternId: string | null = null

  async ngOnInit(): Promise<void> {
    this.metronomePresets.set(await this.metronomePresetService.getAll())
    if (this.takesStrummingPattern()) {
      this.strummingPatterns.set(await this.strummingPatternService.getAll())
    }
    if (this.variationToEdit) {
      const v = this.variationToEdit
      this.name = v.name
      this.description = v.description ?? ''
      this.difficulty = v.difficulty
      this.bpm = v.bpm
      this.key = v.key ?? ''
      this.pattern = v.pattern ?? ''
      this.fingering = v.fingering ?? ''
      this.notes = v.notes ?? ''
      this.metronomePresetId = v.metronomePresetId
      this.strummingPatternId = (v.payload?.['strummingPatternId'] as string | undefined) ?? null
      this.overrides.set((v.payload?.['overrides'] as Overrides | undefined) ?? {})
    }
    await this.loadInherited()
  }

  submit(): void {
    if (!this.name.trim() || this.conflict() || !this.zoneValid()) return
    this.saved.emit({
      name: this.name.trim(),
      description: this.editorValue(this.description),
      difficulty: this.difficulty,
      bpm: this.bpm,
      key: this.key || null,
      pattern: this.pattern || null,
      fingering: this.fingering || null,
      notes: this.editorValue(this.notes),
      metronomePresetId: this.metronomePresetId,
      ...(this.takesStrummingPattern() && {
        payload: this.strummingPayload(),
      }),
      ...(this.inherited() && { payload: this.overridesPayload() }),
      ...(this.exerciseType === 'chord_progression' && { payload: this.progressionPayload() }),
    })
    if (!this.variationToEdit) this.reset()
  }

  /** `null` means "inherit the Exercise's pattern" (ADR-0076). */
  private strummingPayload(): Record<string, unknown> {
    return {
      ...this.variationToEdit?.payload,
      version: 1,
      strummingPatternId: this.strummingPatternId,
    }
  }

  takesStrummingPattern(): boolean {
    return this.exerciseType === 'strumming' || this.exerciseType === 'chord_progression'
  }

  /** An alternate pattern and, for degrees, how long each one lasts (ADR-0085). */
  private progressionPayload(): Record<string, unknown> {
    const base = this.inherited()
      ? this.overridesPayload()
      : { ...this.variationToEdit?.payload, version: 1 }
    const { strummingPatternId: _previous, ...rest } = base as Record<string, unknown>
    return {
      ...rest,
      ...(this.strummingPatternId && { strummingPatternId: this.strummingPatternId }),
    }
  }

  private async loadInherited(): Promise<void> {
    // The durations of a progression by chords belong to the exercise.
    if (this.exercisePayload?.['harmony'] === 'chords') return
    const inheritance = await this.overridableTypes.inheritedBy(
      this.exerciseType,
      this.exercisePayload,
    )
    if (!inheritance) return
    this.overrideFields.set(inheritance.fields)
    this.inherited.set(inheritance.values)
  }

  private overridesPayload(): Record<string, unknown> {
    const overrides = this.overrides()
    const { overrides: _previous, ...rest } = this.variationToEdit?.payload ?? {}
    return { ...rest, version: 1, ...(Object.keys(overrides).length > 0 && { overrides }) }
  }

  private editorValue(html: string): string | null {
    if (!html || html === '<p><br></p>') return null
    return html
  }

  private reset(): void {
    this.name = ''
    this.description = ''
    this.difficulty = null
    this.bpm = null
    this.key = ''
    this.pattern = ''
    this.fingering = ''
    this.notes = ''
    this.metronomePresetId = null
    this.strummingPatternId = null
    this.overrides.set({})
  }
}
