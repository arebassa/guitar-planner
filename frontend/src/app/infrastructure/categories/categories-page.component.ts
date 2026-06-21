import { Component, OnInit, signal, inject } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { CategoryService } from '../../application/category.service'
import { CategoryTreeComponent } from './category-tree.component'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [TranslatePipe, Button, CategoryTreeComponent],
  styles: [
    `
      .categories-page {
        padding: 24px;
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
          [label]="'category.add' | translate"
          severity="primary"
          (onClick)="createCategory()"
        />
      </div>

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
  private readonly router = inject(Router)

  tree = signal<CategoryTreeNode[]>([])
  loading = signal(true)

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  createCategory(): void {
    void this.router.navigate(['/categories', 'new'])
  }

  onEdit(cat: CategoryTreeNode): void {
    void this.router.navigate(['/categories', cat.id, 'edit'])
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
