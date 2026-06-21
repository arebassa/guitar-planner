import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Editor } from 'primeng/editor'
import { Message } from 'primeng/message'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

@Component({
  selector: 'app-tip-edit-page',
  standalone: true,
  imports: [TranslatePipe, FormsModule, Button, Editor, Message],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'tip.edit' | translate }}</h1>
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
      } @else if (!tip()) {
        <p-message severity="error" text="Consejo no encontrado" />
      } @else {
        <div class="card">
          <div class="field">
            <label>{{ 'tip.content' | translate }}</label>
            <p-editor [(ngModel)]="content" name="content" [style]="{ height: '200px' }">
              <ng-template #header>
                <span class="ql-formats">
                  <button type="button" class="ql-bold"></button>
                  <button type="button" class="ql-italic"></button>
                  <button type="button" class="ql-underline"></button>
                  <button type="button" class="ql-strike"></button>
                </span>
                <span class="ql-formats">
                  <button type="button" class="ql-list" value="ordered"></button>
                  <button type="button" class="ql-list" value="bullet"></button>
                </span>
                <span class="ql-formats">
                  <button type="button" class="ql-link"></button>
                  <button type="button" class="ql-clean"></button>
                </span>
              </ng-template>
            </p-editor>
          </div>
          <div style="display:flex;gap:10px;margin-top:14px">
            <p-button [label]="'tip.save' | translate" (onClick)="save()" [disabled]="isEmpty()" />
            <p-button
              [label]="'action.cancel' | translate"
              severity="secondary"
              [outlined]="true"
              (onClick)="back()"
            />
          </div>
        </div>
      }
    </div>
  `,
})
export class TipEditPageComponent implements OnInit {
  private readonly svc = inject(TipService)
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)

  readonly loading = signal(true)
  readonly tip = signal<Tip | null>(null)
  content = ''

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? ''
    try {
      const all = await this.svc.getAll()
      const found = all.find((t) => t.id === id) ?? null
      this.tip.set(found)
      if (found) this.content = found.content
    } finally {
      this.loading.set(false)
    }
  }

  isEmpty(): boolean {
    if (!this.content || this.content === '<p><br></p>') return true
    return this.content.replace(/<[^>]*>/g, '').trim() === ''
  }

  async save(): Promise<void> {
    const t = this.tip()
    if (!t || this.isEmpty()) return
    await this.svc.update(t.id, { content: this.content })
    void this.router.navigate(['/tips'])
  }

  back(): void {
    void this.router.navigate(['/tips'])
  }
}
