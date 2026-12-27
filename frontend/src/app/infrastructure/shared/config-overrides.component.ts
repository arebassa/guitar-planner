import { Component, EventEmitter, Input, Output, inject } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Card } from 'primeng/card'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import {
  stateOf,
  withState,
  type OverrideField,
  type OverrideOption,
  type OverrideState,
  type Overrides,
} from '../../domain/config-overrides'

type ModeValue = { mode: string } & Record<string, unknown>

@Component({
  selector: 'app-config-overrides',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Card, InputNumber, Select],
  styles: [
    `
      .override-row {
        display: grid;
        grid-template-columns: minmax(140px, 1fr) minmax(0, 2fr);
        gap: 8px 16px;
        padding: 8px 0;
        border-bottom: 1px solid var(--surface-border);
        align-items: start;
      }
      .override-row__label {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        padding-top: 8px;
      }
      .override-row__controls {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .override-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .override-chip {
        padding: 4px 10px;
        border: 1px solid var(--surface-border);
        border-radius: 16px;
        background: transparent;
        color: var(--text-color);
        cursor: pointer;
      }
      .override-chip--active {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      @media (max-width: 479px) {
        .override-row {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <p-card [header]="'overrides.title' | translate">
      @for (field of fields; track field.name) {
        <div class="override-row" [attr.data-field]="field.name">
          <span class="override-row__label">{{ field.label | translate }}</span>
          <div class="override-row__controls">
            <p-select
              [options]="stateOptions(field)"
              [ngModel]="stateOf(value, field.name)"
              optionLabel="label"
              optionValue="value"
              styleClass="w-full"
              appendTo="body"
              (onChange)="setState(field, $event.value)"
            />
            @if (stateOf(value, field.name) === 'custom') {
              @switch (field.kind) {
                @case ('choice') {
                  <p-select
                    [options]="translated($any(field).options)"
                    [ngModel]="value[field.name]"
                    optionLabel="label"
                    optionValue="value"
                    styleClass="w-full"
                    appendTo="body"
                    (onChange)="set(field.name, $event.value)"
                  />
                }
                @case ('mode') {
                  <p-select
                    [options]="translated($any(field).options)"
                    [ngModel]="modeOf(field)"
                    optionLabel="label"
                    optionValue="value"
                    styleClass="w-full"
                    appendTo="body"
                    (onChange)="setMode(field, $event.value)"
                  />
                  @if (settingOf(field); as setting) {
                    <label>{{ setting.label | translate }}</label>
                    <p-inputnumber
                      [ngModel]="settingValue(field)"
                      [min]="setting.min"
                      [max]="setting.max"
                      (onInput)="setSetting(field, $event.value)"
                      (onBlur)="onSettingBlur(field, $event)"
                    />
                  }
                }
                @case ('multi') {
                  <div class="override-chips">
                    @for (option of $any(field).options; track option.value) {
                      <button
                        type="button"
                        class="override-chip"
                        [class.override-chip--active]="isSelected(field.name, option.value)"
                        [attr.aria-pressed]="isSelected(field.name, option.value)"
                        (click)="toggle(field, option.value)"
                      >
                        {{ option.label | translate }}
                      </button>
                    }
                  </div>
                }
                @default {
                  <p-inputnumber
                    [ngModel]="value[field.name]"
                    [min]="$any(field).min"
                    [max]="$any(field).max"
                    (onInput)="setNumber(field.name, $event.value)"
                    (onBlur)="onNumberBlur(field, $event)"
                  />
                }
              }
            }
          </div>
        </div>
      }
    </p-card>
  `,
})
export class ConfigOverridesComponent {
  @Input({ required: true }) fields: OverrideField[] = []
  @Input({ required: true }) inherited: Overrides = {}
  @Input() value: Overrides = {}
  @Output() readonly valueChange = new EventEmitter<Overrides>()

  private readonly t = inject(TranslateService)
  readonly stateOf = stateOf

  stateOptions(field: OverrideField): { value: OverrideState; label: string }[] {
    const inherited = this.describe(field, this.inherited[field.name])
    return [
      { value: 'inherit', label: `${this.t.instant('overrides.inherit')} (${inherited})` },
      { value: 'custom', label: this.t.instant('overrides.custom') },
      ...(field.kind === 'limit'
        ? [{ value: 'none' as const, label: this.t.instant('overrides.no_limit') }]
        : []),
    ]
  }

  translated(options: OverrideOption[]): { value: string | number; label: string }[] {
    return options.map(({ value, label }) => ({ value, label: this.t.instant(label) }))
  }

  describe(field: OverrideField, value: unknown): string {
    if (value === null || value === undefined) {
      return this.t.instant(field.unset ?? 'overrides.no_limit')
    }
    if (!('options' in field)) return String(value)
    if (field.kind === 'multi') return (value as unknown[]).join(', ')
    const mode = field.kind === 'mode' ? (value as ModeValue) : null
    const option = field.options.find((o) => o.value === (mode ? mode.mode : value))
    if (!option) return String(value)
    const label = this.t.instant(option.label)
    return mode && option.setting ? `${label}, ${mode[option.setting.name]}` : label
  }

  setState(field: OverrideField, state: OverrideState): void {
    const next = withState(this.value, field, state, this.inherited[field.name])
    this.emit(next)
  }

  set(name: string, value: unknown): void {
    this.emit({ ...this.value, [name]: value })
  }

  modeOf(field: OverrideField): string {
    return (this.value[field.name] as ModeValue).mode
  }

  settingOf(field: OverrideField): OverrideOption['setting'] | null {
    if (field.kind !== 'mode') return null
    return field.options.find((o) => o.value === this.modeOf(field))?.setting ?? null
  }

  settingValue(field: OverrideField): number {
    return (this.value[field.name] as ModeValue)[this.settingOf(field)!.name] as number
  }

  setMode(field: OverrideField, mode: string): void {
    if (field.kind !== 'mode') return
    const setting = field.options.find((o) => o.value === mode)?.setting
    this.set(field.name, { mode, ...(setting && { [setting.name]: setting.initial }) })
  }

  setSetting(field: OverrideField, value: string | number | null): void {
    if (typeof value !== 'number') return
    const setting = this.settingOf(field)!
    this.set(field.name, { mode: this.modeOf(field), [setting.name]: value })
  }

  /** An empty box is someone retyping: nothing changes until they leave it. */
  setNumber(name: string, value: string | number | null): void {
    if (typeof value === 'number') this.set(name, value)
  }

  onNumberBlur(field: OverrideField, event: Event): void {
    if ((event.target as HTMLInputElement).value === '' && 'min' in field) {
      this.set(field.name, field.min)
    }
  }

  onSettingBlur(field: OverrideField, event: Event): void {
    if ((event.target as HTMLInputElement).value === '') {
      this.setSetting(field, this.settingOf(field)!.min)
    }
  }

  isSelected(name: string, option: string | number): boolean {
    return (this.value[name] as (string | number)[]).includes(option)
  }

  /** The last selected chip stays: an empty set means nothing to practise. */
  toggle(field: OverrideField, option: string | number): void {
    if (field.kind !== 'multi') return
    const selected = this.value[field.name] as (string | number)[]
    const next = field.options
      .map((o) => o.value)
      .filter((v) => (v === option ? !selected.includes(v) : selected.includes(v)))
    if (next.length > 0) this.set(field.name, next)
  }

  private emit(value: Overrides): void {
    this.value = value
    this.valueChange.emit(value)
  }
}
