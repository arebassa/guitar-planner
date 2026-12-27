import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core'
import { NgComponentOutlet } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { FormsModule } from '@angular/forms'
import { Button } from 'primeng/button'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { VariationService } from '../../application/variation.service'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import { ExerciseTypeRegistryService } from '../exercise-types/exercise-type-registry.service'
import { VariationListComponent } from './variation-list.component'
import { VariationFormComponent } from './variation-form.component'
import { ExerciseAttachmentPanelComponent } from './exercise-attachment-panel.component'
import type { Exercise } from '../../domain/exercise'
import type { Variation, CreateVariationInput, UpdateVariationInput } from '../../domain/variation'
import type { MetronomePreset } from '../../domain/metronome-preset'

@Component({
  selector: 'app-exercise-detail',
  standalone: true,
  imports: [
    NgComponentOutlet,
    TranslatePipe,
    FormsModule,
    Button,
    ToggleSwitch,
    Toast,
    ConfirmDialog,
    VariationListComponent,
    VariationFormComponent,
    ExerciseAttachmentPanelComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .detail-card {
        display: flex;
        flex-direction: column;
        gap: 0;
      }

      .detail-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 16px;
      }

      .detail-title {
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--text);
        margin: 0;
      }

      .prop-row {
        display: flex;
        align-items: baseline;
        gap: 8px;
        padding: 6px 0;
        border-bottom: 1px solid var(--border);
      }

      .prop-row:last-of-type {
        border-bottom: none;
      }

      .prop-label {
        font-size: 0.78rem;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        min-width: 130px;
        flex-shrink: 0;
      }

      .prop-value {
        color: var(--text);
        font-size: 0.95rem;
      }

      .prop-value.mono {
        font-family: var(--font-mono);
      }

      .repertoire-section {
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 14px 16px;
        margin: 12px 0;
        background: var(--primary-pale);
      }

      .repertoire-section legend {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--primary-dark);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 0 6px;
      }

      .section-divider {
        border: none;
        border-top: 1px solid var(--border);
        margin: 16px 0;
      }

      .variations-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 10px;
      }

      .variations-title {
        font-size: 1rem;
        font-weight: 600;
        color: var(--text);
        margin: 0;
      }

      .archived-toggle {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.85rem;
        color: var(--text-secondary);
        cursor: pointer;
      }

      .detail-footer {
        margin-top: 20px;
        padding-top: 16px;
        border-top: 1px solid var(--border);
        display: flex;
        justify-content: flex-end;
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="card detail-card">
      <div class="detail-header">
        <h3 class="detail-title">{{ exercise.name }}</h3>
        <p-button
          [label]="'exercise.close' | translate"
          severity="secondary"
          [outlined]="true"
          (onClick)="closed.emit()"
        />
      </div>

      <div class="prop-row">
        <span class="prop-label">{{ 'exercise.difficulty' | translate }}</span>
        <span class="prop-value">{{ exercise.difficulty }}/5</span>
      </div>

      <div class="prop-row">
        <span class="prop-label">{{ 'exercise.field.physical_intensity' | translate }}</span>
        <span class="prop-value">
          {{ exercise.physicalIntensity }}/5 —
          {{ 'exercise.physical_intensity.' + exercise.physicalIntensity | translate }}
        </span>
      </div>

      @if (exercise.isWarmup) {
        <div class="prop-row">
          <span class="prop-label">{{ 'exercise.field.is_warmup' | translate }}</span>
          <span class="prop-value" style="color: var(--primary-color); font-weight: 600;">
            {{ 'exercise.warmup_badge' | translate }}
          </span>
        </div>
      }

      @if (exercise.bpm) {
        <div class="prop-row">
          <span class="prop-label">{{ 'exercise.bpm' | translate }}</span>
          <span class="prop-value mono">{{ exercise.bpm }}</span>
        </div>
      }

      @if (metronomePresetName()) {
        <div class="prop-row">
          <span class="prop-label">{{ 'exercise.field.metronome_preset' | translate }}</span>
          <span class="prop-value">{{ metronomePresetName() }}</span>
        </div>
      }

      @if (exercise.manualPriority) {
        <div class="prop-row">
          <span class="prop-label">{{ 'exercise.manual_priority' | translate }}</span>
          <span class="prop-value">{{
            'exercise.priority_' + exercise.manualPriority | translate
          }}</span>
        </div>
      }

      <div class="prop-row">
        <span class="prop-label">{{ 'exercise.favorite' | translate }}</span>
        <span class="prop-value">{{ exercise.favorite ? '★' : '—' }}</span>
      </div>

      <div class="prop-row">
        <span class="prop-label">{{ 'exercise.categories' | translate }}</span>
        <span class="prop-value">{{ exercise.categories.map((c) => c.name).join(', ') }}</span>
      </div>

      @if (exercise.instructions) {
        <div class="prop-row">
          <span class="prop-label">{{ 'exercise.instructions' | translate }}</span>
          <span class="prop-value rich-text" [innerHTML]="exercise.instructions"></span>
        </div>
      }

      @if (exercise.type === 'repertoire') {
        <fieldset class="repertoire-section">
          <legend>{{ 'exercise.repertoire_section' | translate }}</legend>
          @if (exercise.title) {
            <div class="prop-row">
              <span class="prop-label">{{ 'exercise.piece_title' | translate }}</span>
              <span class="prop-value">{{ exercise.title }}</span>
            </div>
          }
          @if (exercise.artistComposer) {
            <div class="prop-row">
              <span class="prop-label">{{ 'exercise.artist_composer' | translate }}</span>
              <span class="prop-value">{{ exercise.artistComposer }}</span>
            </div>
          }
          @if (exercise.section) {
            <div class="prop-row">
              <span class="prop-label">{{ 'exercise.piece_section' | translate }}</span>
              <span class="prop-value">{{ exercise.section }}</span>
            </div>
          }
          @if (exercise.pieceStatusKey) {
            <div class="prop-row">
              <span class="prop-label">{{ 'exercise.repertoire_status' | translate }}</span>
              <span class="prop-value">{{
                'catalog.repertoire_status.' + exercise.pieceStatusKey | translate
              }}</span>
            </div>
          }
          @if (exercise.currentBpm) {
            <div class="prop-row">
              <span class="prop-label">{{ 'exercise.current_bpm' | translate }}</span>
              <span class="prop-value mono">{{ exercise.currentBpm }}</span>
            </div>
          }
          @if (exercise.targetBpm) {
            <div class="prop-row">
              <span class="prop-label">{{ 'exercise.target_bpm' | translate }}</span>
              <span class="prop-value mono">{{ exercise.targetBpm }}</span>
            </div>
          }
        </fieldset>
      }

      @if (screenComponent()) {
        <fieldset class="repertoire-section">
          <legend>{{ 'exercise.type_' + exercise.type | translate }}</legend>
          <ng-container
            [ngComponentOutlet]="screenComponent()!"
            [ngComponentOutletInputs]="{ payload: exercise.payload }"
          />
        </fieldset>
      }

      <app-exercise-attachment-panel [exerciseId]="exercise.id" [readOnly]="readOnly" />

      @if (!readOnly) {
        <hr class="section-divider" />

        <div class="variations-header">
          <h4 class="variations-title">{{ 'variation.title' | translate }}</h4>
          <div style="display:flex; gap:10px; align-items:center;">
            <div style="display:flex;align-items:center;gap:6px">
              <p-toggleswitch
                [ngModel]="showArchived()"
                (onChange)="toggleArchived()"
                inputId="varArch"
              />
              <label
                for="varArch"
                style="font-size:13px;color:var(--text-secondary);cursor:pointer"
              >
                {{ 'variation.show_archived' | translate }}
              </label>
            </div>
            @if (!variationBeingEdited()) {
              <p-button
                [label]="(showForm() ? 'variation.cancel' : 'variation.add') | translate"
                size="small"
                [severity]="showForm() ? 'secondary' : 'primary'"
                [outlined]="showForm()"
                (onClick)="showForm.set(!showForm())"
              />
            } @else {
              <p-button
                [label]="'variation.cancel' | translate"
                size="small"
                severity="secondary"
                [outlined]="true"
                (onClick)="cancelVarForm()"
              />
            }
          </div>
        </div>

        @if (showForm() && !variationBeingEdited()) {
          <app-variation-form
            [exerciseType]="exercise.type"
            [exercisePayload]="$any(exercise.payload)"
            (saved)="onVariationSave($event)"
            (cancelled)="showForm.set(false)"
          />
        }

        @if (variationBeingEdited()) {
          <app-variation-form
            [exerciseType]="exercise.type"
            [exercisePayload]="$any(exercise.payload)"
            [variationToEdit]="variationBeingEdited()"
            (saved)="onVariationSave($event)"
            (cancelled)="cancelVarForm()"
          />
        }

        <app-variation-list
          [variations]="variations()"
          [metronomePresets]="metronomePresets()"
          (editRequested)="onEditVariation($event)"
          (archived)="confirmArchive($event)"
          (deleted)="confirmDelete($event)"
        />
      }
    </div>
  `,
})
export class ExerciseDetailComponent implements OnInit {
  @Input() exercise!: Exercise
  /** `quick-practice-page` sets this to `true`: Quick Practice is a
   *  look-don't-touch view of the Exercise, not a management screen — no
   *  Variation management (Quick Practice always practices the base
   *  Exercise, never a Variation, ADR-0067) and no Attachment upload/
   *  delete (cascades to `app-exercise-attachment-panel`'s own
   *  `[readOnly]`). Defaults to `false` so the existing `exercises-page`
   *  consumer is unaffected. */
  @Input() readOnly = false
  @Output() closed = new EventEmitter<void>()

  private readonly variationSvc = inject(VariationService)
  private readonly metronomePresetSvc = inject(MetronomePresetService)
  private readonly registry = inject(ExerciseTypeRegistryService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  screenComponent = signal<import('@angular/core').Type<unknown> | null>(null)

  variations = signal<Variation[]>([])
  showForm = signal(false)
  showArchived = signal(false)
  variationBeingEdited = signal<Variation | null>(null)
  metronomePresets = signal<MetronomePreset[]>([])
  metronomePresetName = computed(
    () =>
      this.metronomePresets().find((p) => p.id === this.exercise.metronomePresetId)?.name ?? null,
  )

  async ngOnInit(): Promise<void> {
    const plugin = this.registry.resolve(this.exercise.type)
    this.screenComponent.set(plugin?.screenComponent ?? null)
    this.metronomePresets.set(await this.metronomePresetSvc.getAll())
    if (!this.readOnly) await this.loadVariations()
  }

  toggleArchived(): void {
    this.showArchived.update((v) => !v)
    this.loadVariations()
  }

  onEditVariation(v: Variation): void {
    this.variationBeingEdited.set(v)
    this.showForm.set(false)
  }

  cancelVarForm(): void {
    this.variationBeingEdited.set(null)
  }

  async onVariationSave(input: CreateVariationInput | UpdateVariationInput): Promise<void> {
    const editing = this.variationBeingEdited()
    if (editing) {
      await this.variationSvc.update(this.exercise.id, editing.id, input)
      this.variationBeingEdited.set(null)
    } else {
      await this.variationSvc.create(this.exercise.id, input as CreateVariationInput)
      this.showForm.set(false)
    }
    await this.loadVariations()
  }

  confirmArchive(varId: string): void {
    const variation = this.variations().find((v) => v.id === varId)
    if (!variation) return
    this.confirmationService.confirm({
      header: this.t.instant('variation.archive_confirm_header'),
      message: this.t.instant('variation.archive_confirm_message', {
        name: variation.name,
      }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.variationSvc.archive(this.exercise.id, varId)
          this.messageService.add({
            severity: 'success',
            summary: this.t.instant('variation.archived_ok'),
          })
          await this.loadVariations()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('variation.archive_error'),
          })
        }
      },
    })
  }

  confirmDelete(varId: string): void {
    const variation = this.variations().find((v) => v.id === varId)
    if (!variation) return
    this.confirmationService.confirm({
      header: this.t.instant('variation.delete_confirm_header'),
      message: this.t.instant('variation.delete_confirm_message', {
        name: variation.name,
      }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.variationSvc.delete(this.exercise.id, varId)
          this.messageService.add({
            severity: 'success',
            summary: this.t.instant('variation.deleted_ok'),
          })
          await this.loadVariations()
        } catch (err) {
          const blocked = err instanceof HttpErrorResponse && err.status === 409
          this.messageService.add({
            severity: 'error',
            summary: blocked
              ? this.t.instant('variation.delete_blocked')
              : this.t.instant('variation.delete_error'),
          })
        }
      },
    })
  }

  private async loadVariations(): Promise<void> {
    this.variations.set(await this.variationSvc.getAll(this.exercise.id, this.showArchived()))
  }
}
