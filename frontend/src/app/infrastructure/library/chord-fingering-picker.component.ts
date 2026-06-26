import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
  computed,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Popover } from 'primeng/popover'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import { ChordDiagramComponent } from './chord-diagram.component'
import type { ChordFingering } from '../../domain/chord-fingering'

@Component({
  selector: 'app-chord-fingering-picker',
  standalone: true,
  imports: [Button, Popover, ChordDiagramComponent, TranslatePipe],
  styles: [
    `
      .cfp-trigger-thumb {
        width: 100%;
        aspect-ratio: 4 / 5;
        cursor: pointer;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius-sm, 4px);
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: border-color 0.15s;
      }

      .cfp-trigger-thumb:hover {
        border-color: var(--primary-color);
      }

      .cfp-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        min-width: 240px;
        max-width: 300px;
      }

      .cfp-cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 6px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius-sm, 4px);
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s;
      }

      .cfp-cell:hover {
        background: var(--surface-hover);
        border-color: var(--primary-color);
      }

      .cfp-cell.selected {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 10%, transparent);
      }

      .cfp-none {
        width: 100%;
        height: 60px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        color: var(--text-color-secondary);
      }

      .cfp-label {
        font-size: 10px;
        color: var(--text-color-secondary);
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 72px;
      }

      .cfp-diagram-wrap {
        width: 72px;
      }

      .cfp-empty {
        font-size: 13px;
        color: var(--text-color-secondary);
        padding: 8px 0;
        min-width: 180px;
      }

      .cfp-loading {
        font-size: 13px;
        color: var(--text-color-secondary);
        padding: 8px 0;
        min-width: 180px;
      }
    `,
  ],
  template: `
    <!-- Trigger: thumbnail when a fingering is selected and loaded, icon button otherwise -->
    @if (loaded() && selectedFingering()) {
      <div class="cfp-trigger-thumb" (click)="toggle($event)">
        <app-chord-diagram [fingeringData]="selectedFingering()!.fingeringData" />
      </div>
    } @else {
      <p-button
        [text]="true"
        severity="secondary"
        icon="pi pi-th-large"
        size="small"
        (onClick)="toggle($event)"
      />
    }

    <!-- Picker popover -->
    <p-popover #picker>
      @if (loading()) {
        <div class="cfp-loading">{{ 'common.loading' | translate }}</div>
      } @else if (loaded() && fingerings().length === 0) {
        <div class="cfp-empty">{{ 'library.chord.no_fingerings' | translate }}</div>
      } @else if (loaded()) {
        <div class="cfp-grid">
          <!-- "Sin posición" option -->
          <div class="cfp-cell" [class.selected]="value === null" (click)="select(null)">
            <div class="cfp-none">—</div>
            <span class="cfp-label">{{ 'library.chord.no_position' | translate }}</span>
          </div>
          @for (f of fingerings(); track f.id) {
            <div class="cfp-cell" [class.selected]="value === f.id" (click)="select(f.id)">
              <div class="cfp-diagram-wrap">
                <app-chord-diagram [fingeringData]="f.fingeringData" />
              </div>
              <span class="cfp-label" [title]="f.label">{{ f.label }}</span>
            </div>
          }
        </div>
      }
    </p-popover>
  `,
})
export class ChordFingeringPickerComponent implements OnInit, OnChanges {
  @Input({ required: true }) chordId!: string
  @Input() value: string | null = null
  @Output() valueChange = new EventEmitter<string | null>()

  @ViewChild('picker') pickerRef!: Popover

  private readonly chordFingeringService = inject(ChordFingeringService)

  readonly fingerings = signal<ChordFingering[]>([])
  readonly loading = signal(false)
  readonly loaded = signal(false)

  private loadPromise: Promise<void> | null = null

  readonly selectedFingering = computed(
    () => this.fingerings().find((f) => f.id === this.value) ?? null,
  )

  ngOnInit(): void {
    if (this.value) {
      void this.ensureLoaded()
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['chordId'] && !changes['chordId'].firstChange) {
      this.fingerings.set([])
      this.loaded.set(false)
      this.loadPromise = null
      if (this.value) void this.ensureLoaded()
    }
    if (changes['value'] && this.value && !this.loaded()) {
      void this.ensureLoaded()
    }
  }

  toggle(event: MouseEvent): void {
    this.pickerRef.toggle(event)
    void this.ensureLoaded()
  }

  select(id: string | null): void {
    this.valueChange.emit(id)
    this.pickerRef.hide()
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded()) return
    if (!this.loadPromise) {
      this.loadPromise = (async () => {
        this.loading.set(true)
        try {
          const fingerings = await this.chordFingeringService.getAll(this.chordId)
          this.fingerings.set(fingerings)
        } finally {
          this.loading.set(false)
          this.loaded.set(true)
        }
      })()
    }
    return this.loadPromise
  }
}
