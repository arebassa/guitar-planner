import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'

export interface CatalogEntry {
  key: string
  i18nKey: string
  sortOrder: number
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient)
  private readonly cache = new Map<string, ReadonlyArray<CatalogEntry>>()

  async getValues(catalog: string): Promise<ReadonlyArray<CatalogEntry>> {
    if (this.cache.has(catalog)) {
      return this.cache.get(catalog)!
    }
    const entries = await firstValueFrom(
      this.http.get<CatalogEntry[]>(`/catalogs/${catalog}`)
    )
    this.cache.set(catalog, entries)
    return entries
  }
}
