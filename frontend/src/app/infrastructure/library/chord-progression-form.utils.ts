import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms'
import type { ChordRef } from '../../domain/chord-progression'

function atLeastTwoValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value as ChordRef[]
  return Array.isArray(value) && value.length >= 2 ? null : { atLeastTwo: true }
}

export function createChordProgressionFormControls() {
  return {
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    chords: new FormControl<ChordRef[]>([], {
      validators: [atLeastTwoValidator],
      nonNullable: true,
    }),
    key: new FormControl<string | null>(null),
  }
}

export function extractChordProgressionPayload(
  form: FormGroup<ReturnType<typeof createChordProgressionFormControls>>,
) {
  const v = form.getRawValue()
  return {
    name: v.name.trim(),
    chords: v.chords,
    key: v.key?.trim() || null,
  }
}
