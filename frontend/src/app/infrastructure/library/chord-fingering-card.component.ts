import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { ChordFingeringPickerComponent } from './chord-fingering-picker.component'

@Component({
  selector: 'app-chord-fingering-card',
  standalone: true,
  imports: [TranslatePipe, ChordFingeringPickerComponent],
  styles: [
    `
      .cfc-card {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 8px 6px 6px;
        width: 72px;
        background: var(--surface-hover);
        border: 1px solid transparent;
        border-radius: 6px;
        box-sizing: border-box;
        transition:
          border-color 0.15s,
          background 0.15s;
      }
      .cfc-card:hover {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 6%, var(--surface-hover));
      }
      .cfc-delete {
        position: absolute;
        top: -7px;
        right: -7px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: none;
        background: var(--surface-card);
        color: var(--text-color-secondary);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        opacity: 0;
        transition:
          opacity 0.15s,
          color 0.15s,
          background 0.15s;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
      }
      .cfc-card:hover .cfc-delete {
        opacity: 1;
      }
      .cfc-delete:hover {
        color: #ef4444;
        background: color-mix(in srgb, #ef4444 15%, var(--surface-card));
      }
      .cfc-name {
        font-size: 12px;
        font-weight: 600;
        color: var(--text-color);
        text-align: center;
        width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `,
  ],
  template: `
    <div class="cfc-card">
      @if (showDelete) {
        <button
          type="button"
          class="cfc-delete"
          [attr.aria-label]="'action.remove' | translate"
          (click)="deleted.emit()"
        >
          <i class="pi pi-times" style="font-size:8px"></i>
        </button>
      }
      <app-chord-fingering-picker
        style="width: 60px"
        [chordId]="chordId"
        [value]="fingeringId"
        (valueChange)="fingeringIdChange.emit($event)"
      />
      <span class="cfc-name">{{ name }}</span>
    </div>
  `,
})
export class ChordFingeringCardComponent {
  @Input({ required: true }) chordId!: string
  @Input({ required: true }) name!: string
  @Input() fingeringId: string | null = null
  @Input() showDelete = false
  @Output() fingeringIdChange = new EventEmitter<string | null>()
  @Output() deleted = new EventEmitter<void>()
}
