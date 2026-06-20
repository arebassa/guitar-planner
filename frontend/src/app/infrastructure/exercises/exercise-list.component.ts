import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { TableModule } from 'primeng/table'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import type { Exercise } from '../../domain/exercise'

@Component({
  selector: 'app-exercise-list',
  standalone: true,
  imports: [TranslatePipe, TableModule, Button, Tag],
  template: `
    @if (exercises.length === 0) {
      <div class="empty-state">
        <p>{{ 'exercise.empty' | translate }}</p>
      </div>
    } @else {
      <p-table [value]="exercises" [tableStyle]="{ 'min-width': '40rem' }" stripedRows>
        <ng-template #header>
          <tr>
            <th pSortableColumn="name">
              {{ 'exercise.name' | translate }} <p-sortIcon field="name" />
            </th>
            <th style="width:7rem" pSortableColumn="difficulty">
              {{ 'exercise.difficulty' | translate }} <p-sortIcon field="difficulty" />
            </th>
            <th style="width:8rem">{{ 'exercise.categories' | translate }}</th>
            <th style="width:18rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-ex>
          <tr>
            <td>
              <span style="font-weight:600">{{ ex.name }}</span>
              @if (ex.favorite) {
                <span style="color:var(--warning);margin-left:6px" title="Favorito">★</span>
              }
            </td>
            <td>
              <span style="color:var(--warning)">
                @for (i of [1, 2, 3, 4, 5]; track i) {
                  <span [style.opacity]="i > ex.difficulty ? '0.25' : '1'">★</span>
                }
              </span>
            </td>
            <td>
              @if (ex.categories[0]?.name) {
                <p-tag [value]="ex.categories[0].name" severity="secondary" />
              }
            </td>
            <td>
              <div style="display:flex;gap:6px;justify-content:flex-end">
                <p-button
                  [label]="'exercise.detail' | translate"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  (onClick)="selected.emit(ex)"
                />
                <p-button
                  [label]="'exercise.edit_btn' | translate"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  (onClick)="editRequested.emit(ex)"
                />
                <p-button
                  [label]="'exercise.duplicate' | translate"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  (onClick)="duplicated.emit(ex.id)"
                />
                @if (!ex.archived) {
                  <p-button
                    [label]="'exercise.archive' | translate"
                    size="small"
                    severity="danger"
                    [outlined]="true"
                    (onClick)="archived.emit(ex.id)"
                  />
                }
              </div>
            </td>
          </tr>
        </ng-template>
      </p-table>
    }
  `,
})
export class ExerciseListComponent {
  @Input() exercises: Exercise[] = []
  @Output() selected = new EventEmitter<Exercise>()
  @Output() editRequested = new EventEmitter<Exercise>()
  @Output() archived = new EventEmitter<string>()
  @Output() duplicated = new EventEmitter<string>()
}
