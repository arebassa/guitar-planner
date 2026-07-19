import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Tooltip } from 'primeng/tooltip'

@Component({
  selector: 'app-duration-stepper-input',
  standalone: true,
  imports: [FormsModule, Button, InputText, Tooltip],
  styles: [
    `
      .duration-stepper {
        display: inline-grid;
        grid-template-columns: 22px 54px 22px;
        align-items: center;
        border: 1px solid var(--border);
        border-radius: 6px;
        background: var(--surface-ground);
        overflow: hidden;
        height: 32px;
        flex-shrink: 0;
      }
      .duration-stepper__input {
        width: 54px;
        height: 30px;
        border: 0;
        border-radius: 0;
        border-inline: 1px solid var(--border);
        font-family: var(--font-mono);
        font-size: 0.86rem;
        text-align: center;
        background: transparent;
        color: var(--text);
        padding: 0 2px;
      }
      .duration-stepper__input:focus {
        position: relative;
        z-index: 1;
        box-shadow: inset 0 0 0 1px var(--primary-color);
      }
      .duration-stepper :is(.p-button) {
        width: 22px;
        height: 30px;
        min-width: 22px;
        border-radius: 0;
        padding: 0;
      }
    `,
  ],
  template: `
    <span class="duration-stepper" [pTooltip]="tooltip" tooltipPosition="top">
      <p-button
        type="button"
        icon="pi pi-minus"
        severity="secondary"
        [text]="true"
        size="small"
        [ariaLabel]="decreaseAriaLabel"
        (onClick)="step(-stepSeconds)"
      />
      <input
        pInputText
        class="duration-stepper__input"
        [ngModel]="text"
        (ngModelChange)="onTextChange($event)"
        (focus)="editing = true"
        (blur)="onBlur()"
        inputmode="numeric"
        autocomplete="off"
        [attr.aria-label]="inputAriaLabel"
      />
      <p-button
        type="button"
        icon="pi pi-plus"
        severity="secondary"
        [text]="true"
        size="small"
        [ariaLabel]="increaseAriaLabel"
        (onClick)="step(stepSeconds)"
      />
    </span>
  `,
})
export class DurationStepperInputComponent implements OnChanges {
  @Input() seconds: number | null = null
  @Input() stepSeconds = 1
  @Input() min = 1
  @Input() tooltip = ''
  @Input() inputAriaLabel = 'Duration'
  @Input() decreaseAriaLabel = 'Decrease duration'
  @Input() increaseAriaLabel = 'Increase duration'
  @Output() readonly secondsChange = new EventEmitter<number>()

  text = this.format(this.seconds)
  editing = false

  ngOnChanges(changes: SimpleChanges): void {
    if ('seconds' in changes && !this.editing) {
      this.text = this.format(this.seconds)
    }
  }

  onTextChange(value: string): void {
    this.text = value
    const parsed = this.parse(value)
    if (parsed !== null) {
      this.secondsChange.emit(parsed)
    }
  }

  onBlur(): void {
    this.editing = false
    const parsed = this.parse(this.text)
    this.text = this.format(parsed ?? this.seconds)
  }

  step(deltaSeconds: number): void {
    const next = Math.max(this.min, (this.seconds ?? 0) + deltaSeconds)
    this.text = this.format(next)
    this.secondsChange.emit(next)
  }

  format(seconds: number | null): string {
    const safeSeconds = Math.max(0, seconds ?? 0)
    const minutes = Math.floor(safeSeconds / 60)
    const remainingSeconds = safeSeconds % 60
    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
  }

  parse(value: string | null): number | null {
    if (!value) return null
    const match = /^(\d{1,2}):(\d{1,2})$/.exec(value)
    if (!match) return null
    const minutes = Number(match[1])
    const seconds = Number(match[2])
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds > 59) return null
    return Math.max(this.min, minutes * 60 + seconds)
  }
}
