import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core'
import { ReactiveFormsModule, type FormGroup } from '@angular/forms'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { FloatLabel } from 'primeng/floatlabel'
import { InputText } from 'primeng/inputtext'
import { AutoComplete } from 'primeng/autocomplete'
import { OrderList } from 'primeng/orderlist'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'
import type { ChordRef } from '../../domain/chord-progression'
import { createChordProgressionFormControls } from './chord-progression-form.utils'

@Component({
  selector: 'app-chord-progression-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    FloatLabel,
    InputText,
    AutoComplete,
    OrderList,
  ],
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
      <p-floatlabel>
        <input
          pInputText
          id="field-progression-name"
          [formControl]="ctrl('name')"
          (blur)="touched.emit()"
          style="width: 100%"
        />
        <label for="field-progression-name">{{
          'library.chord_progression.field.name' | translate
        }}</label>
      </p-floatlabel>

      <div class="field">
        <label for="field-progression-chords">{{
          'library.chord_progression.field.chords' | translate
        }}</label>
        <p-autocomplete
          id="field-progression-chords"
          [suggestions]="chordSearchResults()"
          field="name"
          [multiple]="true"
          [(ngModel)]="autocompleteSelection"
          (completeMethod)="searchChords($event)"
          (onSelect)="onChordSelected($event)"
          (onUnselect)="onChordRemoved($event)"
          [placeholder]="'library.chord_progression.field.chords_placeholder' | translate"
        >
          <ng-template #selecteditem let-chord>{{ chord.name }}</ng-template>
          <ng-template #item let-chord>{{ chord.name }}</ng-template>
        </p-autocomplete>

        @if (selectedChords().length > 0) {
          <p-orderlist [value]="orderedChords" [dragdrop]="true" (onReorder)="onReorder()">
            <ng-template #item let-ref>
              <span>{{ chordNameById(ref.chordId) }}</span>
            </ng-template>
          </p-orderlist>
        }
      </div>

      <p-floatlabel>
        <input
          pInputText
          id="field-progression-key"
          [formControl]="ctrl('key')"
          style="width: 100%"
        />
        <label for="field-progression-key">{{
          'library.chord_progression.field.key' | translate
        }}</label>
      </p-floatlabel>
    </div>
  `,
})
export class ChordProgressionFormComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createChordProgressionFormControls>>
  @Output() touched = new EventEmitter<void>()

  private readonly chordService = inject(ChordService)

  readonly chordSearchResults = signal<Chord[]>([])
  readonly selectedChords = signal<ChordRef[]>([])
  private readonly chordNameCache = new Map<string, string>()

  autocompleteSelection: Chord[] = []
  orderedChords: ChordRef[] = []

  ngOnInit(): void {
    const existing = this.ctrl('chords').value
    if (existing.length > 0) {
      this.selectedChords.set(existing)
      this.orderedChords = [...existing]
      this.chordService.search('').then((chords) => {
        for (const c of chords) this.chordNameCache.set(c.id, c.name)
        this.autocompleteSelection = existing
          .map((ref) => chords.find((c) => c.id === ref.chordId))
          .filter((c): c is Chord => c !== undefined)
      })
    }
  }

  ctrl<K extends keyof ReturnType<typeof createChordProgressionFormControls>>(
    name: K,
  ): ReturnType<typeof createChordProgressionFormControls>[K] {
    return this.form.controls[name]
  }

  searchChords(event: { query: string }): void {
    this.chordService.search(event.query).then((results) => {
      for (const c of results) this.chordNameCache.set(c.id, c.name)
      this.chordSearchResults.set(results)
    })
  }

  onChordSelected(event: { value: Chord }): void {
    const chord = event.value
    this.chordNameCache.set(chord.id, chord.name)
    const ref: ChordRef = { chordId: chord.id, fingeringId: null }
    const updated = [...this.selectedChords(), ref]
    this.selectedChords.set(updated)
    this.orderedChords = updated
    this.ctrl('chords').setValue(updated)
    this.touched.emit()
  }

  onChordRemoved(event: { value: Chord }): void {
    const updated = this.selectedChords().filter((r) => r.chordId !== event.value.id)
    this.selectedChords.set(updated)
    this.orderedChords = updated
    this.ctrl('chords').setValue(updated)
    this.touched.emit()
  }

  onReorder(): void {
    const updated = [...this.orderedChords]
    this.selectedChords.set(updated)
    this.ctrl('chords').setValue(updated)
    this.touched.emit()
  }

  chordNameById(id: string): string {
    return this.chordNameCache.get(id) ?? id
  }
}
