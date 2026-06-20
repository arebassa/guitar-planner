import { Component, OnInit, signal, computed, inject } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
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
  imports: [TranslatePipe, CategoryFormComponent, CategoryTreeComponent],
  template: `
    <section>
      <h2>{{ 'category.title' | translate }}</h2>

      <button (click)="showForm.set(!showForm())">
        {{ (showForm() ? 'category.cancel' : 'category.add') | translate }}
      </button>

      @if (showForm()) {
        <app-category-form
          [flatCategories]="flat()"
          (saved)="onCreate($event)"
          (cancelled)="showForm.set(false)"
        />
      }

      @if (loading()) {
        <p>{{ 'common.loading' | translate }}</p>
      } @else if (tree().length === 0) {
        <p>{{ 'category.empty' | translate }}</p>
      } @else {
        <app-category-tree [nodes]="tree()" (archive)="onArchive($event)" />
      }
    </section>
  `,
})
export class CategoriesPageComponent implements OnInit {
  private readonly svc = inject(CategoryService)

  tree = signal<CategoryTreeNode[]>([])
  loading = signal(true)
  showForm = signal(false)
  flat = computed(() => flattenTree(this.tree()))

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  async onCreate(data: {
    name: string
    type: CategoryType
    parentId: string | null
  }): Promise<void> {
    await this.svc.create(data)
    this.showForm.set(false)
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
