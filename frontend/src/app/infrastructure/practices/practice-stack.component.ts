import { Component, OnInit, inject, signal, output } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { PracticeService } from '../../application/practice.service'
import { TemplateService } from '../../application/template.service'
import type { Practice } from '../../domain/practice'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-practice-stack',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  styles: [
    `
      .stack-page {
        padding: 24px;
      }

      .generate-row {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 24px;
      }

      .generate-row label {
        color: var(--text-secondary);
        font-size: 14px;
        font-weight: 500;
      }

      .template-select {
        padding: 8px 12px;
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        background: var(--bg-card);
        color: var(--text);
        font-size: 14px;
        min-width: 200px;
        outline: none;
        cursor: pointer;
      }

      .template-select:focus {
        border-color: var(--primary);
        box-shadow: 0 0 0 3px var(--primary-pale);
      }

      .count-input {
        width: 64px;
        padding: 8px 10px;
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        background: var(--bg-card);
        color: var(--text);
        font-size: 14px;
        outline: none;
        text-align: center;
      }

      .count-input:focus {
        border-color: var(--primary);
        box-shadow: 0 0 0 3px var(--primary-pale);
      }

      .blocking-notice {
        margin-bottom: 16px;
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
        margin-bottom: 16px;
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
        margin-top: 0;
      }

      .chip {
        display: inline-flex;
        align-items: baseline;
        gap: 4px;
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
    <div class="stack-page">
      <div class="section-header">
        <h2 class="page-title">{{ 'practice.title' | translate }}</h2>
      </div>

      <div class="generate-row">
        <label>{{ 'practice.select_template' | translate }}</label>
        <select class="template-select" (change)="onTemplateChange($event)">
          <option value="">— {{ 'practice.choose' | translate }} —</option>
          @for (t of templates(); track t.id) {
            <option [value]="t.id">{{ t.name }}</option>
          }
        </select>
        <input class="count-input" type="number" [(ngModel)]="generateCount" min="1" max="10" />
        <button class="btn btn-primary" [disabled]="!selectedTemplateId()" (click)="generate()">
          {{ 'practice.generate' | translate }}
        </button>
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
            <span class="card-title"
              >{{ 'practice.practice' | translate }} #{{ p.id.slice(0, 8) }}</span
            >
            <span class="card-meta">
              — {{ p.totalDurationMinutes }} {{ 'practice.minutes' | translate }}</span
            >
            <span class="card-meta">
              — {{ p.plannedExercises.length }} {{ 'practice.exercises' | translate }}</span
            >
            @if (p.isOutdated) {
              <span class="badge badge-warning"> ⚠ {{ 'practice.outdated' | translate }}</span>
            }
            @if (p.regeneratedFromId) {
              <span class="badge badge-neutral"> ↺ {{ 'practice.regenerated' | translate }}</span>
            }
          </div>

          <ul class="chips-list">
            @for (pe of p.plannedExercises; track pe.id) {
              <li class="badge badge-neutral chip">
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
              </li>
            }
          </ul>

          <div class="card-actions">
            <button class="btn btn-primary" [disabled]="!!blockingPractice()" (click)="start(p)">
              {{ 'practice.start' | translate }}
            </button>
            <button class="btn btn-ghost btn-sm" (click)="regenerate(p.id)">
              ↺ {{ 'practice.regenerate' | translate }}
            </button>
            <button class="btn btn-danger btn-sm" (click)="discard(p.id)">
              ✕ {{ 'practice.discard' | translate }}
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class PracticeStackComponent implements OnInit {
  readonly startExecution = output<Practice>()

  private readonly practiceSvc = inject(PracticeService)
  private readonly templateSvc = inject(TemplateService)

  templates = signal<PracticeTemplate[]>([])
  practices = signal<Practice[]>([])
  selectedTemplateId = signal<string>('')
  blockingPractice = signal<Practice | null>(null)
  generateCount = 1

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadTemplates(), this.loadPractices()])
  }

  onTemplateChange(event: Event): void {
    this.selectedTemplateId.set((event.target as HTMLSelectElement).value)
  }

  async generate(): Promise<void> {
    if (!this.selectedTemplateId()) return
    await this.practiceSvc.generate(this.selectedTemplateId(), this.generateCount)
    await this.loadPractices()
  }

  async start(practice: Practice): Promise<void> {
    const started = await this.practiceSvc.start(practice.id)
    this.startExecution.emit(started)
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
  }

  private async loadPractices(): Promise<void> {
    this.practices.set(await this.practiceSvc.getPending())
  }
}
