import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Category, CategoryTreeNode, CategoryType } from '../domain/category'

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly http = inject(HttpClient)

  getAll(includeArchived = false): Promise<CategoryTreeNode[]> {
    const params = includeArchived ? '?includeArchived=true' : ''
    return firstValueFrom(this.http.get<CategoryTreeNode[]>(`/categories${params}`))
  }

  create(data: { name: string; type: CategoryType; parentId: string | null }): Promise<Category> {
    return firstValueFrom(this.http.post<Category>('/categories', data))
  }

  update(
    id: string,
    data: { name?: string; type?: CategoryType; parentId?: string | null },
  ): Promise<Category> {
    return firstValueFrom(this.http.patch<Category>(`/categories/${id}`, data))
  }

  archive(id: string): Promise<Category> {
    return firstValueFrom(this.http.post<Category>(`/categories/${id}/archive`, {}))
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/categories/${id}`))
  }
}
