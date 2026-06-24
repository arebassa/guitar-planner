import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import {
  FormsModule,
  ReactiveFormsModule,
  FormGroup,
  FormControl,
  Validators,
} from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Rating } from 'primeng/rating'
import { InputText } from 'primeng/inputtext'
import { MessageService } from 'primeng/api'
import { ChordService } from '../../application/chord.service'
import { ChordNameBuilderComponent } from './chord-name-builder.component'

@Component({
  selector: 'app-library-chord-form-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    TranslatePipe,
    Button,
    Toast,
    Message,
    Skeleton,
    Rating,
    InputText,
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
        display: grid;
        grid-template-columns: 1fr 280px;
        gap: 32px;
        padding: 24px;
        max-width: 960px;
        align-items: start;
      }
      .metadata-col {
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding-top: 4px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .field label {
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--text-color-secondary);
      }
      .tag-picker {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .tag-chip {
        height: 28px;
        padding: 0 12px;
        border: 1px solid var(--surface-border);
        border-radius: 12px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .tag-chip:hover:not(.tag-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .tag-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .tag-new-row {
        display: flex;
        gap: 4px;
        align-items: center;
      }
      .tag-new-row input {
        flex: 1;
      }
      @media (max-width: 767px) {
        .page-content {
          grid-template-columns: 1fr;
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

    @if (loading()) {
      <div style="padding: 24px">
        <p-skeleton height="300px" styleClass="w-full" />
      </div>
    } @else if (loadError()) {
      <div style="padding: 24px">
        <p-message severity="error" [text]="'library.chord.load_error' | translate" />
      </div>
    } @else {
      <div class="page-content">
        <!-- Left: chord name builder -->
        <app-chord-name-builder
          [nameControl]="form.controls.name"
          [rootControl]="form.controls.root"
          [qualityControl]="form.controls.quality"
        />

        <!-- Right: metadata -->
        <div class="metadata-col">
          <div class="field">
            <label for="field-difficulty">{{ 'library.chord.field.difficulty' | translate }}</label>
            <p-rating id="field-difficulty" [formControl]="form.controls.difficulty" [stars]="5" />
          </div>

          <div class="field">
            <label>{{ 'library.chord.field.tags' | translate }}</label>

            <!-- New tag input -->
            <div class="tag-new-row">
              <input
                pInputText
                [(ngModel)]="newTagInput"
                [ngModelOptions]="{ standalone: true }"
                (keyup.enter)="addNewTag()"
                [placeholder]="'library.chord.field.tags_placeholder' | translate"
              />
              <p-button
                [text]="true"
                severity="secondary"
                icon="pi pi-plus"
                [ariaLabel]="'action.add' | translate"
                (onClick)="addNewTag()"
              />
            </div>

            <!-- Existing tags as toggle chips -->
            @if (allTags().length > 0) {
              <div class="tag-picker">
                @for (tag of allTags(); track tag) {
                  <button
                    type="button"
                    class="tag-chip"
                    [class.tag-chip--active]="isTagSelected(tag)"
                    (click)="toggleTag(tag)"
                  >
                    {{ tag }}
                  </button>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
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
  newTagInput = ''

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
      // Merge DB tags with selected tags so picker always shows all relevant options
      const merged = [...new Set([...tags, ...this.form.controls.tags.value])].sort()
      this.allTags.set(merged)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  isTagSelected(tag: string): boolean {
    return this.form.controls.tags.value.includes(tag)
  }

  toggleTag(tag: string): void {
    const current = this.form.controls.tags.value
    if (current.includes(tag)) {
      this.form.controls.tags.setValue(current.filter((t) => t !== tag))
    } else {
      this.form.controls.tags.setValue([...current, tag])
    }
  }

  addNewTag(): void {
    const val = this.newTagInput.trim()
    if (!val) return
    // Add to picker list if not already there
    if (!this.allTags().includes(val)) {
      this.allTags.set([...this.allTags(), val].sort())
    }
    // Select it
    if (!this.form.controls.tags.value.includes(val)) {
      this.form.controls.tags.setValue([...this.form.controls.tags.value, val])
    }
    this.newTagInput = ''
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
}
