import { Component, OnInit, signal, computed, inject } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { CategoryService } from '../../application/category.service'
import { CategoryFormComponent } from './category-form.component'
import { CategoryTreeComponent } from './category-tree.component'
import type { CategoryTreeNode, CategoryType } from '../../domain/category'

function flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
  return nodes.flatMap((n) => [n, ...flattenTree(n.children)])
}

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [TranslatePipe, Button, CategoryFormComponent, CategoryTreeComponent],
  styles: [
    `
      .categories-page {
        padding: 24px;
      }

      .page-actions {
        margin-bottom: 20px;
      }

      .tree-section {
        padding: 4px 0;
      }

      .loading-text {
        color: var(--text-muted);
        font-size: 14px;
        padding: 12px 0;
      }
    `,
  ],
  template: `
    <section class="categories-page">
      <div class="section-header">
        <h2 class="page-title">{{ 'category.title' | translate }}</h2>
        <p-button
          [label]="
            (showForm() || categoryBeingEdited() ? 'category.cancel' : 'category.add') | translate
          "
          [severity]="showForm() || categoryBeingEdited() ? 'secondary' : 'primary'"
          [outlined]="!!(showForm() || categoryBeingEdited())"
          (onClick)="toggleOrCancelForm()"
        />
      </div>

      @if (showForm() || categoryBeingEdited()) {
        <app-category-form
          [flatCategories]="flat()"
          [categoryToEdit]="categoryBeingEdited()"
          (saved)="onSave($event)"
          (cancelled)="cancelForm()"
        />
      }

      @if (loading()) {
        <p class="loading-text">{{ 'common.loading' | translate }}</p>
      } @else if (tree().length === 0) {
        <div class="empty-state">
          <p>{{ 'category.empty' | translate }}</p>
        </div>
      } @else {
        <div class="tree-section">
          <app-category-tree
            [nodes]="tree()"
            (archive)="onArchive($event)"
            (editRequested)="onEdit($event)"
          />
        </div>
      }
    </section>
  `,
})
export class CategoriesPageComponent implements OnInit {
  private readonly svc = inject(CategoryService)

  tree = signal<CategoryTreeNode[]>([])
  loading = signal(true)
  showForm = signal(false)
  categoryBeingEdited = signal<CategoryTreeNode | null>(null)
  flat = computed(() => flattenTree(this.tree()))

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onEdit(cat: CategoryTreeNode): void {
    this.categoryBeingEdited.set(cat)
    this.showForm.set(false)
  }

  toggleOrCancelForm(): void {
    if (this.showForm() || this.categoryBeingEdited()) {
      this.cancelForm()
    } else {
      this.showForm.set(true)
    }
  }

  cancelForm(): void {
    this.showForm.set(false)
    this.categoryBeingEdited.set(null)
  }

  async onSave(data: { name: string; type: CategoryType; parentId: string | null }): Promise<void> {
    const editing = this.categoryBeingEdited()
    if (editing) {
      await this.svc.update(editing.id, data)
      this.categoryBeingEdited.set(null)
    } else {
      await this.svc.create(data)
      this.showForm.set(false)
    }
    await this.load()
  }

  async onArchive(id: string): Promise<void> {
    await this.svc.archive(id)
    await this.load()
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    this.tree.set(await this.svc.getAll())
    this.loading.set(false)
  }
}
