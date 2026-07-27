import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { TableModule } from 'primeng/table'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import type { Variation } from '../../domain/variation'
import type { MetronomePreset } from '../../domain/metronome-preset'

@Component({
  selector: 'app-variation-list',
  standalone: true,
  imports: [TranslatePipe, TableModule, Button, Tag],
  template: `
    @if (variations.length === 0) {
      <p style="color:var(--text-muted);font-size:14px">{{ 'variation.empty' | translate }}</p>
    } @else {
      <p-table [value]="variations" [tableStyle]="{ 'min-width': '30rem' }" stripedRows>
        <ng-template #header>
          <tr>
            <th>{{ 'variation.name' | translate }}</th>
            <th style="width:7rem">{{ 'variation.difficulty' | translate }}</th>
            <th style="width:6rem">{{ 'variation.bpm' | translate }}</th>
            <th style="width:6rem">{{ 'variation.key' | translate }}</th>
            <th style="width:10rem">{{ 'exercise.field.metronome_preset' | translate }}</th>
            <th style="width:12rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-v>
          <tr>
            <td>
              <span style="font-weight:600">{{ v.name }}</span>
              @if (v.archived) {
                <p-tag
                  [value]="'variation.archived' | translate"
                  severity="secondary"
                  style="margin-left:8px"
                />
              }
            </td>
            <td>{{ v.resolvedDifficulty }}/5</td>
            <td>{{ v.resolvedBpm ?? '—' }}</td>
            <td>{{ v.key ?? '—' }}</td>
            <td>{{ presetName(v.resolvedMetronomePresetId) ?? '—' }}</td>
            <td>
              <div style="display:flex;gap:6px;justify-content:flex-end">
                <p-button
                  [label]="'variation.edit_btn' | translate"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  (onClick)="editRequested.emit(v)"
                />
                @if (!v.archived) {
                  <p-button
                    [label]="'variation.archive' | translate"
                    size="small"
                    severity="danger"
                    [outlined]="true"
                    (onClick)="archived.emit(v.id)"
                  />
                }
                <p-button
                  [label]="'variation.delete_btn' | translate"
                  size="small"
                  severity="danger"
                  [outlined]="true"
                  (onClick)="deleted.emit(v.id)"
                />
              </div>
            </td>
          </tr>
        </ng-template>
      </p-table>
    }
  `,
})
export class VariationListComponent {
  @Input() variations: Variation[] = []
  @Input() metronomePresets: MetronomePreset[] = []
  @Output() editRequested = new EventEmitter<Variation>()
  @Output() archived = new EventEmitter<string>()
  @Output() deleted = new EventEmitter<string>()

  presetName(id: string | null): string | null {
    if (!id) return null
    return this.metronomePresets.find((p) => p.id === id)?.name ?? null
  }
}
