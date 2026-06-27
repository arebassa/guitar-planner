import { Component, inject } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Editor } from 'primeng/editor'
import { TipService } from '../../application/tip.service'

@Component({
  selector: 'app-tip-new-page',
  standalone: true,
  imports: [TranslatePipe, FormsModule, Button, Editor],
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
          <p-editor [(ngModel)]="content" name="content" [style]="{ height: '200px' }">
            <ng-template #header>
              <span class="ql-formats">
                <select class="ql-header">
                  <option value="1"></option>
                  <option value="2"></option>
                  <option value="3"></option>
                  <option selected></option>
                </select>
              </span>
              <span class="ql-formats">
                <button type="button" class="ql-bold"></button>
                <button type="button" class="ql-italic"></button>
                <button type="button" class="ql-underline"></button>
                <button type="button" class="ql-strike"></button>
              </span>
              <span class="ql-formats">
                <button type="button" class="ql-list" value="ordered"></button>
                <button type="button" class="ql-list" value="bullet"></button>
                <button type="button" class="ql-indent" value="-1"></button>
                <button type="button" class="ql-indent" value="+1"></button>
              </span>
              <span class="ql-formats">
                <button type="button" class="ql-blockquote"></button>
                <button type="button" class="ql-code-block"></button>
              </span>
              <span class="ql-formats">
                <select class="ql-align"></select>
              </span>
              <span class="ql-formats">
                <select class="ql-color"></select>
                <select class="ql-background"></select>
              </span>
              <span class="ql-formats">
                <button type="button" class="ql-link"></button>
                <button type="button" class="ql-image"></button>
              </span>
              <span class="ql-formats">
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
