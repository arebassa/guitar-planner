import { Component, OnInit, inject, signal } from '@angular/core'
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
  template: `
    <div>
      <h2>{{ 'practice.title' | translate }}</h2>

      <div>
        <label>{{ 'practice.select_template' | translate }}</label>
        <select (change)="onTemplateChange($event)">
          <option value="">— {{ 'practice.choose' | translate }} —</option>
          @for (t of templates(); track t.id) {
            <option [value]="t.id">{{ t.name }}</option>
          }
        </select>
        <input type="number" [(ngModel)]="generateCount" min="1" max="10" style="width:60px" />
        <button [disabled]="!selectedTemplateId()" (click)="generate()">
          {{ 'practice.generate' | translate }}
        </button>
      </div>

      @if (practices().length === 0) {
        <p>{{ 'practice.empty' | translate }}</p>
      }

      @for (p of practices(); track p.id) {
        <div class="practice-card">
          <div>
            <strong>{{ 'practice.practice' | translate }} #{{ p.id.slice(0, 8) }}</strong>
            <span> — {{ p.totalDurationMinutes }} {{ 'practice.minutes' | translate }}</span>
            <span> — {{ p.plannedExercises.length }} {{ 'practice.exercises' | translate }}</span>
            @if (p.isOutdated) {
              <span class="outdated-badge"> ⚠ {{ 'practice.outdated' | translate }}</span>
            }
            @if (p.regeneratedFromId) {
              <span class="regen-badge"> ↺ {{ 'practice.regenerated' | translate }}</span>
            }
          </div>

          <ul>
            @for (pe of p.plannedExercises; track pe.id) {
              <li>
                {{ pe.snapshotExerciseName }}
                @if (pe.snapshotVariationName) {
                  <em> — {{ pe.snapshotVariationName }}</em>
                }
                ({{ pe.snapshotDifficulty }}/5
                @if (pe.snapshotBpm) {
                  , {{ pe.snapshotBpm }} BPM
                }
                ) — {{ pe.plannedDurationMinutes }} min
                <span class="reason">
                  ({{ 'catalog.inclusion_reason.' + pe.inclusionReasonKey | translate }})
                </span>
              </li>
            }
          </ul>

          <button (click)="regenerate(p.id)">{{ 'practice.regenerate' | translate }}</button>
          <button (click)="discard(p.id)">{{ 'practice.discard' | translate }}</button>
        </div>
      }
    </div>
  `,
})
export class PracticeStackComponent implements OnInit {
  private readonly practiceSvc = inject(PracticeService)
  private readonly templateSvc = inject(TemplateService)

  templates = signal<PracticeTemplate[]>([])
  practices = signal<Practice[]>([])
  selectedTemplateId = signal<string>('')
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
