import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { InputNumber } from 'primeng/inputnumber'
import { FloatLabel } from 'primeng/floatlabel'
import { Chip } from 'primeng/chip'
import { InputText } from 'primeng/inputtext'
import { AutoComplete } from 'primeng/autocomplete'
import { MessageService } from 'primeng/api'
import { ChordService } from '../../application/chord.service'
import { ChordNameBuilderComponent } from './chord-name-builder.component'

@Component({
  selector: 'app-library-chord-form-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Button,
    Toast,
    Message,
    Skeleton,
    InputNumber,
    FloatLabel,
    Chip,
    InputText,
    AutoComplete,
    ChordNameBuilderComponent,
  ],
  providers: [MessageService],
  styles: [
    `
      .sticky-header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .sticky-header__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .sticky-header__bar h1 {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 700;
        flex: 1;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
        max-width: 720px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .field label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      .tags-input-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .tags-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button [text]="true" icon="pi pi-arrow-left" (onClick)="navigateBack()" />
        <h1>{{ isEditMode() ? form.controls.name.value : ('library.chord.new' | translate) }}</h1>
        <p-button
          [label]="'action.save' | translate"
          [disabled]="form.invalid"
          (onClick)="onSave()"
        />
      </div>
    </div>

    <div class="page-content">
      @if (loading()) {
        <p-skeleton height="300px" styleClass="w-full" />
      } @else {
        @if (loadError()) {
          <p-message severity="error" [text]="'library.chord.load_error' | translate" />
        } @else {
          <!-- Chord name builder -->
          <app-chord-name-builder
            [nameControl]="form.controls.name"
            [rootControl]="form.controls.root"
            [qualityControl]="form.controls.quality"
          />

          <!-- Difficulty -->
          <div class="field">
            <label for="field-difficulty">{{ 'library.chord.field.difficulty' | translate }}</label>
            <p-inputnumber
              id="field-difficulty"
              [formControl]="form.controls.difficulty"
              [min]="1"
              [max]="5"
              [showButtons]="true"
              [step]="1"
              style="width: 140px"
            />
          </div>

          <!-- Tags -->
          <div class="field">
            <label for="field-tags">{{ 'library.chord.field.tags' | translate }}</label>
            <p-autocomplete
              id="field-tags"
              [(ngModel)]="tagInput"
              [ngModelOptions]="{ standalone: true }"
              [suggestions]="tagSuggestions()"
              (completeMethod)="filterTags($event)"
              (keyup.enter)="addTagFromInput()"
              (onSelect)="addTagFromSuggestion($event.value)"
              [placeholder]="'library.chord.field.tags_placeholder' | translate"
              style="width: 100%"
            />
            @if (form.controls.tags.value?.length > 0) {
              <div class="tags-chips">
                @for (tag of form.controls.tags.value; track tag) {
                  <p-chip [label]="tag" [removable]="true" (onRemove)="removeTag(tag)" />
                }
              </div>
            }
          </div>
        }
      }
    </div>
  `,
})
export class LibraryChordFormPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly chordService = inject(ChordService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly isEditMode = signal(false)
  readonly allTags = signal<string[]>([])
  readonly tagSuggestions = signal<string[]>([])
  tagInput = ''

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(1)],
    }),
    root: new FormControl<string | null>(null),
    quality: new FormControl<string | null>(null),
    difficulty: new FormControl<number | null>(null),
    tags: new FormControl<string[]>([], { nonNullable: true }),
  })

  private chordId: string | null = null

  async ngOnInit(): Promise<void> {
    this.chordId = this.route.snapshot.paramMap.get('id')
    this.isEditMode.set(!!this.chordId)

    this.loading.set(true)
    try {
      const [, tags] = await Promise.all([
        this.chordId ? this.loadChord() : Promise.resolve(),
        this.chordService.getTags(),
      ])
      this.allTags.set(tags)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  filterTags(event: { query: string }): void {
    const q = event.query.toLowerCase()
    const existing = new Set(this.form.controls.tags.value)
    this.tagSuggestions.set(
      this.allTags().filter((t) => t.toLowerCase().includes(q) && !existing.has(t)),
    )
  }

  addTagFromInput(): void {
    const val = this.tagInput.trim()
    if (!val) return
    this.addTag(val)
    this.tagInput = ''
  }

  addTagFromSuggestion(tag: string): void {
    this.addTag(tag)
    this.tagInput = ''
  }

  removeTag(tag: string): void {
    const current = this.form.controls.tags.value
    this.form.controls.tags.setValue(current.filter((t) => t !== tag))
  }

  navigateBack(): void {
    if (this.chordId) {
      void this.router.navigate(['/library/chords', this.chordId])
    } else {
      void this.router.navigate(['/library/chords'])
    }
  }

  async onSave(): Promise<void> {
    if (this.form.invalid) return
    const { name, root, quality, difficulty, tags } = this.form.getRawValue()
    try {
      if (this.chordId) {
        await this.chordService.update(this.chordId, { name, root, quality, difficulty, tags })
        void this.router.navigate(['/library/chords', this.chordId])
      } else {
        const created = await this.chordService.create({ name, root, quality, difficulty, tags })
        void this.router.navigate(['/library/chords', created.id])
      }
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord.save_error'),
      })
    }
  }

  private async loadChord(): Promise<void> {
    const chord = await this.chordService.getById(this.chordId!)
    this.form.setValue({
      name: chord.name,
      root: chord.root,
      quality: chord.quality,
      difficulty: chord.difficulty,
      tags: chord.tags,
    })
  }

  private addTag(tag: string): void {
    const current = this.form.controls.tags.value
    if (!current.includes(tag)) {
      this.form.controls.tags.setValue([...current, tag])
    }
  }
}
