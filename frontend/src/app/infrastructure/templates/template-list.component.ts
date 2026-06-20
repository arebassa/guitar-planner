import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-template-list',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    @if (templates.length === 0) {
      <p>{{ 'template.empty' | translate }}</p>
    }
    @for (t of templates; track t.id) {
      <div class="template-card">
        <strong>{{ t.name }}</strong>
        @if (t.archived) {
          <span> ({{ 'template.archived' | translate }})</span>
        }
        <span> — {{ t.totalDurationMinutes }} {{ 'template.minutes' | translate }}</span>
        <span> — {{ t.blocks.length }} {{ 'template.blocks_count' | translate }}</span>
        <button (click)="selected.emit(t)">{{ 'template.view' | translate }}</button>
        @if (!t.archived) {
          <button (click)="duplicated.emit(t.id)">{{ 'template.duplicate' | translate }}</button>
          <button (click)="archived.emit(t.id)">{{ 'template.archive' | translate }}</button>
        }
      </div>
    }
  `,
})
export class TemplateListComponent {
  @Input() templates: PracticeTemplate[] = []
  @Output() selected = new EventEmitter<PracticeTemplate>()
  @Output() duplicated = new EventEmitter<string>()
  @Output() archived = new EventEmitter<string>()
}
