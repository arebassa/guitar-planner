import { Component, Input, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import type { AbstractControl } from '@angular/forms'

const NATURAL_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const

const MODIFIERS = [
  { value: '' as const, label: '♮' },
  { value: '#' as const, label: '#' },
  { value: 'b' as const, label: '♭' },
] as const

const QUALITY_GROUPS = [
  {
    key: 'basic',
    labelKey: 'library.chord.filter.quality_basic',
    values: ['major', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'sus2', 'sus4'],
  },
  {
    key: 'extended',
    labelKey: 'library.chord.filter.quality_extended',
    values: ['m9', '9', '11', '13', 'add9', '6', 'm6', '7sus4'],
  },
  {
    key: 'altered',
    labelKey: 'library.chord.filter.quality_altered',
    values: ['7b5', '7#5', '7b9', '7#9', '7#11', '13b9', '13#9'],
  },
] as const

function assembleName(root: string | null, quality: string | null): string {
  if (!root) return ''
  if (!quality || quality === 'major') return root
  return root + quality
}

function parseRoot(root: string): { natural: string | null; modifier: '' | '#' | 'b' } {
  if (!root) return { natural: null, modifier: '' }
  if (root.length > 1 && root.endsWith('#')) return { natural: root.slice(0, -1), modifier: '#' }
  if (root.length > 1 && root.endsWith('b')) return { natural: root.slice(0, -1), modifier: 'b' }
  return { natural: root, modifier: '' }
}

@Component({
  selector: 'app-chord-name-builder',
  standalone: true,
  imports: [FormsModule, TranslatePipe, InputText],
  styles: [
    `
      .chord-builder {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .builder-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .builder-section__title {
        font-size: 0.8rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-color-secondary);
      }
      .root-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .root-btn {
        min-width: 40px;
        height: 36px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.95rem;
        font-weight: 700;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .root-btn:hover:not(.root-btn--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .root-btn--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .modifier-row {
        display: flex;
        gap: 6px;
      }
      .modifier-btn {
        min-width: 36px;
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color-secondary);
        font-size: 0.875rem;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .modifier-btn:hover:not(.modifier-btn--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .modifier-btn--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .quality-groups {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .quality-group__label {
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        font-style: italic;
        margin-bottom: 4px;
      }
      .quality-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .quality-btn {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 12px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .quality-btn:hover:not(.quality-btn--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .quality-btn--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
    `,
  ],
  template: `
    <div class="chord-builder">
      <!-- Root picker -->
      <div class="builder-section">
        <span class="builder-section__title">{{ 'library.chord.builder.root' | translate }}</span>
        <div class="root-row">
          @for (note of naturalNotes; track note) {
            <button
              type="button"
              class="root-btn"
              [class.root-btn--active]="selectedNatural() === note"
              (click)="pickNatural(note)"
            >
              {{ note }}
            </button>
          }
        </div>
        <div class="modifier-row">
          @for (mod of modifiers; track mod.value) {
            <button
              type="button"
              class="modifier-btn"
              [class.modifier-btn--active]="selectedModifier() === mod.value"
              (click)="pickModifier(mod.value)"
            >
              {{ mod.label }}
            </button>
          }
        </div>
      </div>

      <!-- Quality picker -->
      <div class="builder-section">
        <span class="builder-section__title">{{
          'library.chord.builder.quality' | translate
        }}</span>
        <div class="quality-groups">
          @for (group of qualityGroups; track group.key) {
            <div>
              <div class="quality-group__label">{{ group.labelKey | translate }}</div>
              <div class="quality-chips">
                @for (q of group.values; track q) {
                  <button
                    type="button"
                    class="quality-btn"
                    [class.quality-btn--active]="selectedQuality() === q"
                    (click)="pickQuality(q)"
                  >
                    {{ q === 'major' ? ('library.chord.quality.major' | translate) : q }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Name override field -->
      <div class="builder-section">
        <span class="builder-section__title">{{ 'library.chord.builder.name' | translate }}</span>
        <input
          pInputText
          id="field-chord-name"
          [ngModel]="nameControl.value"
          (ngModelChange)="nameControl.setValue($event)"
          style="width: 100%"
        />
      </div>
    </div>
  `,
})
export class ChordNameBuilderComponent implements OnInit {
  @Input({ required: true }) nameControl!: AbstractControl
  @Input() rootControl?: AbstractControl
  @Input() qualityControl?: AbstractControl

  readonly naturalNotes = NATURAL_NOTES
  readonly modifiers = MODIFIERS
  readonly qualityGroups = QUALITY_GROUPS

  readonly selectedNatural = signal<string | null>(null)
  readonly selectedModifier = signal<'' | '#' | 'b'>('')
  readonly selectedQuality = signal<string | null>(null)

  readonly selectedRoot = computed<string | null>(() => {
    const n = this.selectedNatural()
    if (!n) return null
    return n + this.selectedModifier()
  })

  readonly assembledName = computed(() => assembleName(this.selectedRoot(), this.selectedQuality()))

  ngOnInit(): void {
    if (this.rootControl?.value) {
      const { natural, modifier } = parseRoot(this.rootControl.value)
      this.selectedNatural.set(natural)
      this.selectedModifier.set(modifier)
    }
    if (this.qualityControl?.value) this.selectedQuality.set(this.qualityControl.value)
  }

  pickNatural(note: string): void {
    if (this.selectedNatural() === note) {
      this.selectedNatural.set(null)
      this.selectedModifier.set('')
    } else {
      this.selectedNatural.set(note)
    }
    this.rootControl?.setValue(this.selectedRoot())
    this.syncName()
  }

  pickModifier(mod: '' | '#' | 'b'): void {
    this.selectedModifier.set(this.selectedModifier() === mod && mod !== '' ? '' : mod)
    this.rootControl?.setValue(this.selectedRoot())
    this.syncName()
  }

  pickQuality(quality: string): void {
    this.selectedQuality.set(this.selectedQuality() === quality ? null : quality)
    this.qualityControl?.setValue(this.selectedQuality())
    this.syncName()
  }

  private syncName(): void {
    const name = this.assembledName()
    if (name) this.nameControl.setValue(name)
  }
}
