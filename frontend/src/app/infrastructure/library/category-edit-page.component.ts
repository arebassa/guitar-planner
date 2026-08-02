import { Component, OnInit, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { CategoryService } from '../../application/category.service'
import { CategoryFormComponent } from './category-form.component'
import type { CategoryTreeNode, CategoryType } from '../../domain/category'

function flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
  return nodes.flatMap((n) => [n, ...flattenTree(n.children)])
}

@Component({
  selector: 'app-category-edit-page',
  standalone: true,
  imports: [TranslatePipe, Button, Message, CategoryFormComponent],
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
      @if (loading()) {
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      } @else if (!category()) {
        <p-message severity="error" text="Categoría no encontrada" />
      } @else {
        <app-category-form
          [categoryToEdit]="category()"
          (saved)="onSave($event)"
          (cancelled)="back()"
        />
      }
    </div>
  `,
})
export class CategoryEditPageComponent implements OnInit {
  private readonly svc = inject(CategoryService)
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)

  readonly loading = signal(true)
  readonly category = signal<CategoryTreeNode | null>(null)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? ''
    try {
      const all = await this.svc.getAll()
      const flat = flattenTree(all)
      this.category.set(flat.find((c) => c.id === id) ?? null)
    } finally {
      this.loading.set(false)
    }
  }

  async onSave(data: { name: string; type: CategoryType; parentId: string | null }): Promise<void> {
    const cat = this.category()
    if (!cat) return
    await this.svc.update(cat.id, data)
    void this.router.navigate(['/library/categories'])
  }

  back(): void {
    void this.router.navigate(['/library/categories'])
  }
}
