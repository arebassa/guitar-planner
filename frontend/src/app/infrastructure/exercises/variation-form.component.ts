import { Component, EventEmitter, Output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import type { CreateVariationInput } from '../../domain/variation'

@Component({
  selector: 'app-variation-form',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  template: `
    <form (ngSubmit)="submit()">
      <div>
        <label>{{ 'variation.name' | translate }}</label>
        <input [(ngModel)]="name" name="name" required />
      </div>
      <div>
        <label>{{ 'variation.description' | translate }}</label>
        <textarea [(ngModel)]="description" name="description"></textarea>
      </div>
      <div>
        <label
          >{{ 'variation.difficulty' | translate }} (1–5,
          {{ 'variation.inherit' | translate }})</label
        >
        <input type="number" [(ngModel)]="difficulty" name="difficulty" min="1" max="5" />
      </div>
      <div>
        <label>{{ 'variation.bpm' | translate }} ({{ 'variation.inherit' | translate }})</label>
        <input type="number" [(ngModel)]="bpm" name="bpm" />
      </div>
      <div>
        <label>{{ 'variation.key' | translate }}</label>
        <input [(ngModel)]="key" name="key" />
      </div>
      <div>
        <label>{{ 'variation.pattern' | translate }}</label>
        <input [(ngModel)]="pattern" name="pattern" />
      </div>
      <div>
        <label>{{ 'variation.fingering' | translate }}</label>
        <input [(ngModel)]="fingering" name="fingering" />
      </div>
      <div>
        <label>{{ 'variation.notes' | translate }}</label>
        <textarea [(ngModel)]="notes" name="notes"></textarea>
      </div>
      <button type="submit" [disabled]="!name.trim()">{{ 'variation.save' | translate }}</button>
      <button type="button" (click)="cancelled.emit()">{{ 'variation.cancel' | translate }}</button>
    </form>
  `,
})
export class VariationFormComponent {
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
    this.reset()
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
