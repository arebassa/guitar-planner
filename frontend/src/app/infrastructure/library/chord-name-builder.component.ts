import { Component, Input, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { NgClass } from '@angular/common'
import { TranslatePipe } from '@ngx-translate/core'
import { FloatLabel } from 'primeng/floatlabel'
import { InputText } from 'primeng/inputtext'
import type { AbstractControl } from '@angular/forms'

const ROOTS = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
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

@Component({
  selector: 'app-chord-name-builder',
  standalone: true,
  imports: [NgClass, FormsModule, TranslatePipe, FloatLabel, InputText],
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
      .root-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .root-btn {
        min-width: 40px;
        height: 32px;
        padding: 0 8px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.875rem;
        font-weight: 600;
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
      .preview-label {
        font-size: 1.5rem;
        font-weight: 700;
        color: var(--primary-color);
        min-height: 2rem;
      }
    `,
  ],
  template: `
    <div class="chord-builder">
      <!-- Root picker -->
      <div class="builder-section">
        <span class="builder-section__title">{{ 'library.chord.builder.root' | translate }}</span>
        <div class="root-grid">
          @for (root of roots; track root) {
            <button
              type="button"
              class="root-btn"
              [class.root-btn--active]="selectedRoot() === root"
              (click)="pickRoot(root)"
            >
              {{ root }}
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

      <!-- Assembled name preview + override field -->
      <div class="builder-section">
        <span class="builder-section__title">{{ 'library.chord.builder.name' | translate }}</span>
        @if (assembledName()) {
          <span class="preview-label">{{ assembledName() }}</span>
        }
        <p-floatlabel>
          <input
            pInputText
            id="field-chord-name"
            [ngModel]="nameControl.value"
            (ngModelChange)="nameControl.setValue($event)"
            style="width: 100%"
          />
          <label for="field-chord-name">{{ 'library.chord.field.name' | translate }}</label>
        </p-floatlabel>
      </div>
    </div>
  `,
})
export class ChordNameBuilderComponent implements OnInit {
  @Input({ required: true }) nameControl!: AbstractControl
  @Input() rootControl?: AbstractControl
  @Input() qualityControl?: AbstractControl

  readonly roots = ROOTS
  readonly qualityGroups = QUALITY_GROUPS

  readonly selectedRoot = signal<string | null>(null)
  readonly selectedQuality = signal<string | null>(null)

  readonly assembledName = computed(() => assembleName(this.selectedRoot(), this.selectedQuality()))

  ngOnInit(): void {
    if (this.rootControl?.value) this.selectedRoot.set(this.rootControl.value)
    if (this.qualityControl?.value) this.selectedQuality.set(this.qualityControl.value)
  }

  pickRoot(root: string): void {
    this.selectedRoot.set(this.selectedRoot() === root ? null : root)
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
