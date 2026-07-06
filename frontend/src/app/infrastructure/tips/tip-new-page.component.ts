import { Component, inject } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { TipService } from '../../application/tip.service'
import { RichTextEditorComponent } from '../shared/rich-text-editor.component'

@Component({
  selector: 'app-tip-new-page',
  standalone: true,
  imports: [TranslatePipe, FormsModule, Button, RichTextEditorComponent],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'tip.add' | translate }}</h1>
        <p-button
          [label]="'action.back' | translate"
          severity="secondary"
          [outlined]="true"
          icon="pi pi-arrow-left"
          (onClick)="back()"
        />
      </div>
      <div class="card">
        <div class="field">
          <label>{{ 'tip.content' | translate }}</label>
          <app-rich-text-editor [(ngModel)]="content" name="content" height="200px" />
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
    </div>
  `,
})
export class TipNewPageComponent {
  private readonly svc = inject(TipService)
  private readonly router = inject(Router)

  content = ''

  isEmpty(): boolean {
    if (!this.content || this.content === '<p><br></p>') return true
    return this.content.replace(/<[^>]*>/g, '').trim() === ''
  }

  async save(): Promise<void> {
    if (this.isEmpty()) return
    await this.svc.create({ content: this.content })
    void this.router.navigate(['/tips'])
  }

  back(): void {
    void this.router.navigate(['/tips'])
  }
}
