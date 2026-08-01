import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { TriadShape, TriadShapeNote } from '../domain/triad-shape'

@Injectable({ providedIn: 'root' })
export class TriadShapeService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/triad-shapes'

  async getAll(): Promise<TriadShape[]> {
    return firstValueFrom(this.http.get<TriadShape[]>(this.base))
  }

  async getById(id: string): Promise<TriadShape> {
    return firstValueFrom(this.http.get<TriadShape>(`${this.base}/${id}`))
  }

  async update(id: string, notes: TriadShapeNote[]): Promise<TriadShape> {
    return firstValueFrom(this.http.put<TriadShape>(`${this.base}/${id}`, { notes }))
  }

  async restoreDefault(id: string): Promise<TriadShape> {
    return firstValueFrom(this.http.post<TriadShape>(`${this.base}/${id}/restore`, {}))
  }
}
