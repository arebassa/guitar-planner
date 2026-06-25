import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Select } from 'primeng/select'
import { InputNumber } from 'primeng/inputnumber'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { PracticeService } from '../../application/practice.service'
import { TemplateService } from '../../application/template.service'
import type { Practice } from '../../domain/practice'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-practice-stack',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Select, InputNumber, Button, Tag],
  styles: [
    `
      .generate-row {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .generate-row label {
        color: var(--text-secondary);
        font-size: 14px;
        font-weight: 500;
      }
      .blocking-notice {
        padding: 10px 14px;
        background: var(--primary-pale);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        color: var(--text-secondary);
        font-size: 13px;
      }
      .practice-card {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 20px;
        box-shadow: var(--shadow-sm);
      }
      .card-header {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .card-title {
        font-weight: 600;
        color: var(--text);
        font-size: 15px;
      }
      .card-meta {
        color: var(--text-secondary);
        font-size: 13px;
      }
      .chips-list {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 16px;
        list-style: none;
        padding: 0;
      }
      .chip-reason {
        color: var(--text-muted);
        font-style: italic;
        font-size: 11px;
      }
      .card-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
    `,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'practice.title' | translate }}</h1>
      </div>

      <div class="generate-row">
        <label>{{ 'practice.select_template' | translate }}</label>
        <p-select
          [(ngModel)]="selectedTemplateId"
          [options]="templateOptions()"
          optionValue="value"
          optionLabel="label"
          [placeholder]="'practice.choose' | translate"
          style="min-width:200px"
        />
        <p-inputnumber
          [(ngModel)]="generateCount"
          [min]="1"
          [max]="10"
          [inputStyle]="{ width: '64px', textAlign: 'center' }"
        />
        <p-button
          [label]="'practice.generate' | translate"
          [disabled]="!selectedTemplateId"
          (onClick)="generate()"
        />
      </div>

      @if (blockingPractice()) {
        <p class="blocking-notice">
          {{ 'practice.blocked_by_active' | translate }} #{{ blockingPractice()!.id.slice(0, 8) }}
        </p>
      }

      @if (practices().length === 0) {
        <div class="empty-state">
          <p>{{ 'practice.empty' | translate }}</p>
        </div>
      }

      @for (p of practices(); track p.id) {
        <div class="practice-card">
          <div class="card-header">
            <span class="card-title">
              {{ 'practice.practice' | translate }} #{{ p.id.slice(0, 8) }}
            </span>
            <span class="card-meta"
              >— {{ p.totalDurationMinutes }} {{ 'practice.minutes' | translate }}</span
            >
            <span class="card-meta"
              >— {{ p.plannedExercises.length }} {{ 'practice.exercises' | translate }}</span
            >
            @if (p.isOutdated) {
              <p-tag
                [value]="'practice.outdated' | translate"
                severity="warn"
                icon="pi pi-exclamation-triangle"
              />
            }
            @if (p.regeneratedFromId) {
              <p-tag [value]="'practice.regenerated' | translate" severity="secondary" />
            }
          </div>

          <ul class="chips-list">
            @for (pe of p.plannedExercises; track pe.id) {
              <li>
                <p-tag severity="secondary">
                  <span>
                    {{ pe.snapshotExerciseName }}
                    @if (pe.snapshotVariationName) {
                      <em> — {{ pe.snapshotVariationName }}</em>
                    }
                    <span class="chip-reason">
                      ({{ pe.snapshotDifficulty }}/5
                      @if (pe.snapshotBpm) {
                        , {{ pe.snapshotBpm }} BPM
                      }
                      — {{ pe.plannedDurationMinutes }} min —
                      {{ 'catalog.inclusion_reason.' + pe.inclusionReasonKey | translate }})
                    </span>
                  </span>
                </p-tag>
              </li>
            }
          </ul>

          <div class="card-actions">
            @if (p.state === 'in_progress' || p.state === 'paused') {
              <p-button
                [label]="'practice.resume' | translate"
                icon="pi pi-play"
                (onClick)="navigate(p)"
              />
            } @else {
              <p-button
                [label]="'practice.start' | translate"
                [disabled]="!!blockingPractice()"
                (onClick)="start(p)"
              />
            }
            <p-button
              [label]="'practice.regenerate' | translate"
              icon="pi pi-refresh"
              severity="secondary"
              [outlined]="true"
              size="small"
              (onClick)="regenerate(p.id)"
            />
            <p-button
              [label]="'practice.discard' | translate"
              icon="pi pi-times"
              severity="danger"
              [outlined]="true"
              size="small"
              (onClick)="discard(p.id)"
            />
          </div>
        </div>
      }
    </div>
  `,
})
export class PracticeStackComponent implements OnInit {
  private readonly practiceSvc = inject(PracticeService)
  private readonly templateSvc = inject(TemplateService)
  private readonly router = inject(Router)

  templates = signal<PracticeTemplate[]>([])
  practices = signal<Practice[]>([])
  blockingPractice = signal<Practice | null>(null)
  generateCount = 1
  selectedTemplateId = ''

  templateOptions = signal<{ value: string; label: string }[]>([])

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadTemplates(), this.loadPractices()])
  }

  async generate(): Promise<void> {
    if (!this.selectedTemplateId) return
    await this.practiceSvc.generate(this.selectedTemplateId, this.generateCount)
    await this.loadPractices()
  }

  async start(practice: Practice): Promise<void> {
    const started = await this.practiceSvc.start(practice.id)
    void this.router.navigate(['/practices', started.id, 'execute'])
  }

  navigate(practice: Practice): void {
    void this.router.navigate(['/practices', practice.id, 'execute'])
  }

  async regenerate(id: string): Promise<void> {
    await this.practiceSvc.regenerate(id)
    await this.loadPractices()
  }

  async discard(id: string): Promise<void> {
    await this.practiceSvc.discard(id)
    await this.loadPractices()
  }

  private async loadTemplates(): Promise<void> {
    this.templates.set(await this.templateSvc.getAll())
    this.templateOptions.set(this.templates().map((t) => ({ value: t.id, label: t.name })))
  }

  private async loadPractices(): Promise<void> {
    this.practices.set(await this.practiceSvc.getPending())
    this.blockingPractice.set(
      this.practices().find((p) => p.state === 'in_progress' || p.state === 'paused') ?? null,
    )
  }
}
