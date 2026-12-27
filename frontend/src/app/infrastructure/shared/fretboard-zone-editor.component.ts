import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Select } from 'primeng/select'
import { ChordService } from '../../application/chord.service'
import {
  FretboardZoneService,
  type FretboardPreset,
} from '../../application/fretboard-zone.service'
import { ScaleService } from '../../application/scale.service'
import type { Overrides } from '../../domain/config-overrides'
import { PITCH_CLASSES, zoneOf, type FretPosition } from '../../domain/fretboard-zone'
import { FretboardPickerComponent } from './fretboard-picker.component'

/** Settings a practice preset may hold (ADR-0081). */
const PACE_FIELDS = [
  'timer',
  'noteCount',
  'endCondition',
  'onTimeUp',
  'answerMode',
  'onWrongAnswer',
]
const INHERIT = 'inherit'
const CUSTOM = 'custom'
type NoteFilter = { kind: string; notes?: string[]; scaleId?: string; chordId?: string }

/**
 * Where an Exercise or Variation asks: zone, note filter and presets. It edits
 * only those overrides, and the API says which positions they give.
 */
@Component({
  selector: 'app-fretboard-zone-editor',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Card,
    InputText,
    Message,
    Select,
    FretboardPickerComponent,
  ],
  styles: [
    `
      .rows {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .field label {
        font-size: 0.875rem;
        color: var(--text-color-secondary);
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .chip {
        padding: 4px 10px;
        border: 1px solid var(--surface-border);
        border-radius: 16px;
        background: transparent;
        color: var(--text-color);
        cursor: pointer;
      }
      .chip[aria-pressed='true'] {
        border-color: var(--primary-color);
        border-width: 2px;
        font-weight: 700;
      }
      .save-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
    `,
  ],
  template: `
    <p-card [header]="'fretboard_zone.title' | translate">
      <div class="rows">
        <div class="field" data-testid="zone-source">
          <label>{{ 'fretboard_zone.zone' | translate }}</label>
          <p-select
            [options]="zoneOptions()"
            [ngModel]="zoneChoice()"
            optionLabel="label"
            optionValue="value"
            appendTo="body"
            styleClass="w-full"
            (onChange)="chooseZone($event.value)"
          />
        </div>

        <div class="field" data-testid="note-filter">
          <label>{{ 'fretboard_zone.notes' | translate }}</label>
          <p-select
            [options]="filterOptions()"
            [ngModel]="filter()?.kind ?? 'inherit'"
            optionLabel="label"
            optionValue="value"
            appendTo="body"
            styleClass="w-full"
            (onChange)="chooseFilter($event.value)"
          />
          @if (filter()?.kind === 'notes') {
            <div class="chips">
              @for (note of allNotes; track note) {
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="filter()!.notes!.includes(note)"
                  (click)="toggleNote(note)"
                >
                  {{ note }}
                </button>
              }
            </div>
          }
          @if (filter()?.kind === 'scale') {
            <p-select
              data-testid="filter-scale"
              [options]="scales()"
              [ngModel]="filter()!.scaleId"
              optionLabel="name"
              optionValue="id"
              [filter]="true"
              filterBy="name"
              appendTo="body"
              [placeholder]="'fretboard_zone.choose' | translate"
              (onChange)="set('noteFilter', { kind: 'scale', scaleId: $event.value })"
            />
          }
          @if (filter()?.kind === 'chord') {
            <p-select
              data-testid="filter-chord"
              [options]="chords()"
              [ngModel]="filter()!.chordId"
              optionLabel="name"
              optionValue="id"
              [filter]="true"
              filterBy="name"
              [virtualScroll]="true"
              [virtualScrollItemSize]="36"
              appendTo="body"
              [placeholder]="'fretboard_zone.choose' | translate"
              (onChange)="set('noteFilter', { kind: 'chord', chordId: $event.value })"
            />
          }
        </div>

        <div class="field" data-testid="practice-preset">
          <label>{{ 'fretboard_zone.pace' | translate }}</label>
          <p-select
            [options]="paceOptions()"
            [ngModel]="value()['practicePresetId'] ?? 'inherit'"
            optionLabel="label"
            optionValue="value"
            appendTo="body"
            styleClass="w-full"
            (onChange)="
              set('practicePresetId', $event.value === 'inherit' ? undefined : $event.value)
            "
          />
        </div>

        @if (error()) {
          <p-message severity="error" data-testid="zone-error" [text]="error()!" />
        } @else {
          <span data-testid="zone-total">
            {{ 'fretboard_zone.total' | translate: { total: positions().length } }}
          </span>
        }

        <app-fretboard-picker
          [positions]="pickerPositions()"
          [mode]="zoneChoice() === 'custom' ? 'multiple' : 'readonly'"
          [lastFret]="lastFret()"
          (positionsChange)="choosePositions($event)"
        />

        <div class="save-row">
          <input
            pInputText
            data-testid="preset-name"
            [(ngModel)]="presetName"
            [ngModelOptions]="{ standalone: true }"
            [placeholder]="'fretboard_zone.preset_name' | translate"
            [attr.aria-label]="'fretboard_zone.preset_name' | translate"
          />
          <p-button
            data-testid="save-zone-preset"
            severity="secondary"
            [outlined]="true"
            [label]="'fretboard_zone.save_zone' | translate"
            [disabled]="!presetName.trim() || zoneChoice() !== 'custom' || !!error()"
            (onClick)="savePreset('zone')"
          />
          <p-button
            data-testid="save-pace-preset"
            severity="secondary"
            [outlined]="true"
            [label]="'fretboard_zone.save_pace' | translate"
            [disabled]="!presetName.trim() || !hasPace()"
            (onClick)="savePreset('practice')"
          />
        </div>
        @if (saveError()) {
          <p-message severity="error" [text]="saveError()!" />
        }
      </div>
    </p-card>
  `,
})
export class FretboardZoneEditorComponent {
  readonly drillId = input.required<string>()
  /** What a Variation inherits from its Exercise; null when editing the Exercise. */
  readonly exerciseOverrides = input<Overrides | null>(null)
  readonly value = input<Overrides>({})
  readonly valueChange = output<Overrides>()
  readonly validChange = output<boolean>()

  private readonly api = inject(FretboardZoneService)
  private readonly scaleService = inject(ScaleService)
  private readonly chordService = inject(ChordService)
  private readonly t = inject(TranslateService)

  readonly allNotes = PITCH_CLASSES
  readonly presets = signal<FretboardPreset[]>([])
  readonly scales = signal<{ id: string; name: string }[]>([])
  readonly chords = signal<{ id: string; name: string }[]>([])
  readonly positions = signal<FretPosition[]>([])
  readonly error = signal<string | null>(null)
  readonly saveError = signal<string | null>(null)
  presetName = ''
  private previewCount = 0

  readonly filter = computed(() => (this.value()['noteFilter'] as NoteFilter | undefined) ?? null)
  readonly zoneChoice = computed(() => {
    if (this.value()['zone']) return CUSTOM
    return (this.value()['zonePresetId'] as string | undefined) ?? INHERIT
  })
  /** A custom zone shows what was chosen; otherwise, what would be asked. */
  readonly pickerPositions = computed(() => {
    const zone = this.value()['zone'] as ReturnType<typeof zoneOf> | undefined
    if (!zone) return this.positions()
    return zone.include.flatMap(({ strings, frets }) =>
      strings.flatMap((string) =>
        frets.flatMap((f) =>
          typeof f === 'number'
            ? [{ string, fret: f }]
            : Array.from({ length: f.to - f.from + 1 }, (_, i) => ({ string, fret: f.from + i })),
        ),
      ),
    )
  })
  readonly lastFret = computed(() => (this.pickerPositions().some((p) => p.fret > 12) ? 22 : 12))

  constructor() {
    void this.load()
    effect(() => {
      const request = {
        fretboardDrillId: this.drillId(),
        ...(this.exerciseOverrides() === null
          ? { overrides: this.value() }
          : { overrides: this.exerciseOverrides()!, variationOverrides: this.value() }),
      }
      untracked(() => void this.preview(request))
    })
  }

  zoneOptions() {
    return [
      { value: INHERIT, label: this.t.instant('overrides.inherit') },
      { value: CUSTOM, label: this.t.instant('fretboard_zone.custom') },
      ...this.presetOptions('zone'),
    ]
  }

  paceOptions() {
    return [
      { value: INHERIT, label: this.t.instant('overrides.inherit') },
      ...this.presetOptions('practice'),
    ]
  }

  filterOptions() {
    return [INHERIT, 'all', 'natural', 'altered', 'notes', 'scale', 'chord'].map((value) => ({
      value,
      label: this.t.instant(
        value === INHERIT ? 'overrides.inherit' : `fretboard_zone.filter_${value}`,
      ),
    }))
  }

  chooseZone(choice: string): void {
    const next: Overrides = { ...this.value() }
    delete next['zone']
    delete next['zonePresetId']
    if (choice === CUSTOM) next['zone'] = zoneOf(this.positions())
    else if (choice !== INHERIT) next['zonePresetId'] = choice
    this.valueChange.emit(next)
  }

  choosePositions(positions: FretPosition[]): void {
    this.set('zone', zoneOf(positions))
  }

  chooseFilter(kind: string): void {
    if (kind === INHERIT) return this.set('noteFilter', undefined)
    if (kind === 'scale') void this.loadScales()
    if (kind === 'chord') void this.loadChords()
    this.set('noteFilter', { kind, ...(kind === 'notes' && { notes: ['C'] }) })
  }

  /** The last note stays: none would leave nothing to ask. */
  toggleNote(note: string): void {
    const chosen = this.filter()!.notes!
    const notes = PITCH_CLASSES.filter((n) =>
      n === note ? !chosen.includes(n) : chosen.includes(n),
    )
    if (notes.length > 0) this.set('noteFilter', { kind: 'notes', notes })
  }

  set(name: string, value: unknown): void {
    const next: Overrides = { ...this.value(), [name]: value }
    if (value === undefined) delete next[name]
    // A note filter and a list of allowed notes cannot both be stated.
    if (name === 'noteFilter' && value !== undefined) delete next['allowedNotes']
    this.valueChange.emit(next)
  }

  hasPace(): boolean {
    return PACE_FIELDS.some((name) => name in this.value())
  }

  async savePreset(kind: 'zone' | 'practice'): Promise<void> {
    this.saveError.set(null)
    const value = this.value()
    const definition =
      kind === 'zone'
        ? { zone: value['zone'] }
        : {
            settings: Object.fromEntries(
              PACE_FIELDS.filter((name) => name in value).map((name) => [name, value[name]]),
            ),
          }
    try {
      const preset = await this.api.createPreset({
        kind,
        name: this.presetName.trim(),
        ...definition,
      })
      this.presets.update((all) => [...all, preset])
      this.presetName = ''
      if (kind === 'zone') this.chooseZone(preset.id)
    } catch (err) {
      this.saveError.set(this.messageOf(err))
    }
  }

  private presetOptions(kind: 'zone' | 'practice') {
    return this.presets()
      .filter((p) => p.kind === kind)
      .map((p) => ({ value: p.id, label: p.name }))
  }

  private async load(): Promise<void> {
    this.presets.set(await this.api.presets())
    if (this.filter()?.kind === 'scale') await this.loadScales()
    if (this.filter()?.kind === 'chord') await this.loadChords()
  }

  private async loadScales(): Promise<void> {
    if (this.scales().length === 0) this.scales.set(await this.scaleService.getAll())
  }

  private async loadChords(): Promise<void> {
    if (this.chords().length === 0) this.chords.set(await this.chordService.search(''))
  }

  private async preview(request: Parameters<FretboardZoneService['preview']>[0]): Promise<void> {
    const current = ++this.previewCount
    this.validChange.emit(false)
    try {
      const { positions } = await this.api.preview(request)
      if (current !== this.previewCount) return
      this.positions.set(positions)
      this.error.set(null)
      this.validChange.emit(true)
    } catch (err) {
      if (current !== this.previewCount) return
      this.positions.set([])
      this.error.set(this.messageOf(err))
    }
  }

  private messageOf(err: unknown): string {
    const detail = (err as { error?: { error?: string } }).error?.error
    return `${this.t.instant('fretboard_zone.invalid')}${detail ? `: ${detail}` : ''}`
  }
}
