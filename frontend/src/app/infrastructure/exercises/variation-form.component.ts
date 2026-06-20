import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { Textarea } from 'primeng/textarea'
import { InputNumber } from 'primeng/inputnumber'
import { Button } from 'primeng/button'
import type { CreateVariationInput, Variation } from '../../domain/variation'

@Component({
  selector: 'app-variation-form',
  standalone: true,
  imports: [FormsModule, TranslatePipe, InputText, Textarea, InputNumber, Button],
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
        <input pInputText [(ngModel)]="name" name="name" required />
      </div>
      <div class="field">
        <label>{{ 'variation.description' | translate }}</label>
        <textarea pTextarea [(ngModel)]="description" name="description" rows="2"></textarea>
      </div>
      <div class="row2">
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
            [placeholder]="'variation.inherit' | translate"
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
      <div class="field">
        <label>{{ 'variation.fingering' | translate }}</label>
        <input pInputText [(ngModel)]="fingering" name="fingering" />
      </div>
      <div class="field">
        <label>{{ 'variation.notes' | translate }}</label>
        <textarea pTextarea [(ngModel)]="notes" name="notes" rows="2"></textarea>
      </div>
      <div class="form-actions">
        <p-button type="submit" [label]="'variation.save' | translate" [disabled]="!name.trim()" />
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
  @Output() saved = new EventEmitter<CreateVariationInput>()
  @Output() cancelled = new EventEmitter<void>()

  name = ''
  description = ''
  difficulty: number | null = null
  bpm: number | null = null
  key = ''
  pattern = ''
  fingering = ''
  notes = ''

  ngOnInit(): void {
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
    }
  }

  submit(): void {
    if (!this.name.trim()) return
    this.saved.emit({
      name: this.name.trim(),
      description: this.description || null,
      difficulty: this.difficulty,
      bpm: this.bpm,
      key: this.key || null,
      pattern: this.pattern || null,
      fingering: this.fingering || null,
      notes: this.notes || null,
    })
    if (!this.variationToEdit) this.reset()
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
  }
}
