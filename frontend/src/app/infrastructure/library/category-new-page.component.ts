import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { CategoryService } from '../../application/category.service'
import { CategoryFormComponent } from './category-form.component'
import type { CategoryTreeNode, CategoryType } from '../../domain/category'

function flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
  return nodes.flatMap((n) => [n, ...flattenTree(n.children)])
}

@Component({
  selector: 'app-category-new-page',
  standalone: true,
  imports: [TranslatePipe, Button, CategoryFormComponent],
  template: `
    <div class="page-content">
      <div class="section-header">
        <p-button
          [label]="'action.back' | translate"
          severity="secondary"
          [outlined]="true"
          icon="pi pi-arrow-left"
          (onClick)="back()"
        />
      </div>
      <app-category-form
        [flatCategories]="flatCategories()"
        (saved)="onSave($event)"
        (cancelled)="back()"
      />
    </div>
  `,
})
export class CategoryNewPageComponent implements OnInit {
  private readonly svc = inject(CategoryService)
  private readonly router = inject(Router)

  private readonly categories = signal<CategoryTreeNode[]>([])
  readonly flatCategories = computed(() => flattenTree(this.categories()))

  async ngOnInit(): Promise<void> {
    this.categories.set(await this.svc.getAll())
  }

  async onSave(data: { name: string; type: CategoryType; parentId: string | null }): Promise<void> {
    await this.svc.create(data)
    void this.router.navigate(['/library/categories'])
  }

  back(): void {
    void this.router.navigate(['/library/categories'])
  }
}
