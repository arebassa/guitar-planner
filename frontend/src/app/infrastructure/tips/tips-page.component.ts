import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { TableModule } from 'primeng/table'
import { Button } from 'primeng/button'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Editor } from 'primeng/editor'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

@Component({
  selector: 'app-tips-page',
  standalone: true,
  imports: [TranslatePipe, FormsModule, TableModule, Button, ToggleSwitch, Editor],
  styles: [
    `
      .edit-cell {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .edit-actions {
        display: flex;
        gap: 6px;
      }
    `,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'tip.title' | translate }}</h1>
        <p-button
          [label]="(showForm() ? 'tip.cancel' : 'tip.add') | translate"
          [severity]="showForm() ? 'secondary' : 'primary'"
          [outlined]="showForm()"
          (onClick)="showForm.set(!showForm())"
        />
      </div>

      @if (showForm()) {
        <div class="card">
          <div class="field">
            <label>{{ 'tip.content' | translate }}</label>
            <p-editor [(ngModel)]="draft.content" name="draftContent" [style]="{ height: '150px' }">
              <ng-template #header>
                <span class="ql-formats">
                  <button type="button" class="ql-bold"></button>
                  <button type="button" class="ql-italic"></button>
                  <button type="button" class="ql-underline"></button>
                  <button type="button" class="ql-strike"></button>
                </span>
                <span class="ql-formats">
                  <select class="ql-color"></select>
                  <select class="ql-background"></select>
                </span>
                <span class="ql-formats">
                  <select class="ql-header">
                    <option value="1"></option>
                    <option value="2"></option>
                    <option value="3"></option>
                    <option selected></option>
                  </select>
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
                  <button type="button" class="ql-link"></button>
                </span>
                <span class="ql-formats">
                  <button type="button" class="ql-clean"></button>
                </span>
              </ng-template>
            </p-editor>
          </div>
          <div style="display:flex;gap:10px;margin-top:14px">
            <p-button
              [label]="'tip.save' | translate"
              (onClick)="save()"
              [disabled]="isEditorEmpty(draft.content)"
            />
            <p-button
              [label]="'tip.cancel' | translate"
              severity="secondary"
              [outlined]="true"
              (onClick)="cancelForm()"
            />
          </div>
        </div>
      }

      @if (loading()) {
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      } @else if (tips().length === 0) {
        <div class="empty-state">
          <div style="font-size:36px">💡</div>
          <p>{{ 'tip.empty' | translate }}</p>
        </div>
      } @else {
        <p-table [value]="tips()" [tableStyle]="{ 'min-width': '40rem' }" stripedRows>
          <ng-template #header>
            <tr>
              <th>{{ 'tip.content' | translate }}</th>
              <th style="width:7rem">{{ 'tip.shown' | translate }}</th>
              <th style="width:6rem">{{ 'tip.active_label' | translate }}</th>
              <th style="width:14rem"></th>
            </tr>
          </ng-template>
          <ng-template #body let-tip>
            <tr>
              <td>
                @if (editingId() === tip.id) {
                  <div class="edit-cell">
                    <p-editor
                      [(ngModel)]="editContent"
                      [name]="'editContent_' + tip.id"
                      [style]="{ height: '120px' }"
                    >
                      <ng-template #header>
                        <span class="ql-formats">
                          <button type="button" class="ql-bold"></button>
                          <button type="button" class="ql-italic"></button>
                          <button type="button" class="ql-underline"></button>
                          <button type="button" class="ql-strike"></button>
                        </span>
                        <span class="ql-formats">
                          <select class="ql-color"></select>
                          <select class="ql-background"></select>
                        </span>
                        <span class="ql-formats">
                          <select class="ql-header">
                            <option value="1"></option>
                            <option value="2"></option>
                            <option value="3"></option>
                            <option selected></option>
                          </select>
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
                          <button type="button" class="ql-link"></button>
                        </span>
                        <span class="ql-formats">
                          <button type="button" class="ql-clean"></button>
                        </span>
                      </ng-template>
                    </p-editor>
                    <div class="edit-actions">
                      <p-button
                        [label]="'tip.save' | translate"
                        size="small"
                        (onClick)="saveEdit(tip.id)"
                        [disabled]="isEditorEmpty(editContent)"
                      />
                      <p-button
                        [label]="'tip.cancel' | translate"
                        size="small"
                        severity="secondary"
                        [outlined]="true"
                        (onClick)="editingId.set(null)"
                      />
                    </div>
                  </div>
                } @else {
                  <span class="rich-text" [innerHTML]="tip.content"></span>
                }
              </td>
              <td style="color:var(--text-muted)">{{ tip.timesShown }}</td>
              <td>
                <p-toggleswitch
                  [ngModel]="tip.active"
                  (onChange)="toggleActive(tip)"
                  [inputId]="'active_' + tip.id"
                />
              </td>
              <td>
                @if (editingId() !== tip.id) {
                  <div style="display:flex;gap:6px;justify-content:flex-end">
                    <p-button
                      [label]="'tip.edit' | translate"
                      size="small"
                      severity="secondary"
                      [outlined]="true"
                      (onClick)="startEdit(tip)"
                    />
                    <p-button
                      [label]="'tip.delete' | translate"
                      size="small"
                      severity="danger"
                      [outlined]="true"
                      (onClick)="remove(tip.id)"
                    />
                  </div>
                }
              </td>
            </tr>
          </ng-template>
        </p-table>
      }
    </div>
  `,
})
export class TipsPageComponent implements OnInit {
  private readonly svc = inject(TipService)

  protected readonly tips = signal<Tip[]>([])
  protected readonly loading = signal(true)
  protected readonly showForm = signal(false)
  protected readonly editingId = signal<string | null>(null)
  protected draft = { content: '' }
  protected editContent = ''

  async ngOnInit(): Promise<void> {
    await this.reload()
  }

  private async reload(): Promise<void> {
    this.loading.set(true)
    try {
      this.tips.set(await this.svc.getAll())
    } finally {
      this.loading.set(false)
    }
  }

  protected isEditorEmpty(html: string): boolean {
    if (!html || html === '<p><br></p>') return true
    return html.replace(/<[^>]*>/g, '').trim() === ''
  }

  async save(): Promise<void> {
    if (this.isEditorEmpty(this.draft.content)) return
    await this.svc.create({ content: this.draft.content })
    this.draft = { content: '' }
    this.showForm.set(false)
    await this.reload()
  }

  cancelForm(): void {
    this.draft = { content: '' }
    this.showForm.set(false)
  }

  startEdit(tip: Tip): void {
    this.editingId.set(tip.id)
    this.editContent = tip.content
  }

  async saveEdit(id: string): Promise<void> {
    if (this.isEditorEmpty(this.editContent)) return
    await this.svc.update(id, { content: this.editContent })
    this.editingId.set(null)
    await this.reload()
  }

  async toggleActive(tip: Tip): Promise<void> {
    await this.svc.update(tip.id, { active: !tip.active })
    await this.reload()
  }

  async remove(id: string): Promise<void> {
    await this.svc.delete(id)
    await this.reload()
  }
}
