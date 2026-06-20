import { Component, EventEmitter, Input, Output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import type { CategoryTreeNode, CategoryType } from '../../domain/category'

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  styles: [
    `
      .form-card {
        margin-bottom: 24px;
      }

      .form-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 16px 0;
      }

      .fields {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .form-actions {
        display: flex;
        gap: 8px;
        margin-top: 20px;
      }
    `,
  ],
  template: `
    <div class="card form-card">
      <h3 class="form-title">{{ 'category.new_title' | translate }}</h3>
      <form (ngSubmit)="submit()">
        <div class="fields">
          <div class="field">
            <label>{{ 'category.name' | translate }}</label>
            <input [(ngModel)]="name" name="name" required />
          </div>
          <div class="field">
            <label>{{ 'category.type' | translate }}</label>
            <select [(ngModel)]="type" name="type">
              <option value="exercise">{{ 'category.type_exercise' | translate }}</option>
              <option value="tip">{{ 'category.type_tip' | translate }}</option>
              <option value="shared">{{ 'category.type_shared' | translate }}</option>
            </select>
          </div>
          <div class="field">
            <label>{{ 'category.parent' | translate }}</label>
            <select [(ngModel)]="parentId" name="parentId">
              <option [value]="null">{{ 'category.no_parent' | translate }}</option>
              @for (cat of flatCategories; track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">{{ 'category.save' | translate }}</button>
          <button class="btn btn-ghost" type="button" (click)="cancelled.emit()">
            {{ 'category.cancel' | translate }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class CategoryFormComponent {
  @Input() flatCategories: CategoryTreeNode[] = []
  @Output() saved = new EventEmitter<{
    name: string
    type: CategoryType
    parentId: string | null
  }>()
  @Output() cancelled = new EventEmitter<void>()

  name = ''
  type: CategoryType = 'exercise'
  parentId: string | null = null

  submit(): void {
    if (!this.name.trim()) return
    this.saved.emit({ name: this.name.trim(), type: this.type, parentId: this.parentId })
    this.name = ''
    this.parentId = null
  }
}
