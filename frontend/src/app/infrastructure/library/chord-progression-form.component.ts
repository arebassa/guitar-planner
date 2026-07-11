import { Component, EventEmitter, Input, Output } from '@angular/core'
import { ReactiveFormsModule, type FormGroup } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import type { ChordRef } from '../../domain/chord-progression'
import { createChordProgressionFormControls } from './chord-progression-form.utils'
import { ChordSequenceEditorComponent } from './chord-sequence-editor.component'

@Component({
  selector: 'app-chord-progression-form',
  standalone: true,
  imports: [ReactiveFormsModule, TranslatePipe, InputText, ChordSequenceEditorComponent],
  styles: [
    `
      .chord-progression-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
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
    `,
  ],
  template: `
    <div class="chord-progression-form">
      <div class="field">
        <label for="field-progression-name">{{
          'library.chord_progression.field.name' | translate
        }}</label>
        <input
          pInputText
          id="field-progression-name"
          [formControl]="ctrl('name')"
          (blur)="touched.emit()"
          style="width: 100%"
        />
      </div>

      <div class="field">
        <label for="field-progression-chords">{{
          'library.chord_progression.field.chords' | translate
        }}</label>
        <app-chord-sequence-editor
          fieldId="field-progression-chords"
          [initialValue]="ctrl('chords').value"
          (valueChange)="onChordsChange($event)"
        />
      </div>

      <div class="field">
        <label for="field-progression-key">{{
          'library.chord_progression.field.key' | translate
        }}</label>
        <input
          pInputText
          id="field-progression-key"
          [formControl]="ctrl('key')"
          style="width: 100%"
        />
      </div>
    </div>
  `,
})
export class ChordProgressionFormComponent {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createChordProgressionFormControls>>
  @Output() touched = new EventEmitter<void>()

  ctrl<K extends keyof ReturnType<typeof createChordProgressionFormControls>>(
    name: K,
  ): ReturnType<typeof createChordProgressionFormControls>[K] {
    return this.form.controls[name]
  }

  onChordsChange(chords: ChordRef[]): void {
    this.ctrl('chords').setValue(chords)
    this.touched.emit()
  }
}
