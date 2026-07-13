import {
  Component,
  ElementRef,
  Input,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core'
import { FormsModule, ReactiveFormsModule } from '@angular/forms'
import { FormGroup } from '@angular/forms'
import { toSignal } from '@angular/core/rxjs-interop'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Select } from 'primeng/select'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { GuitarProFileService } from '../../../application/guitar-pro-file.service'
import { CatalogService } from '../../../application/catalog.service'
import type { CatalogEntry } from '../../../application/catalog.service'
import type { Exercise } from '../../../domain/exercise'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

// General MIDI program numbers 24–31 cover the guitar family (acoustic/electric,
// clean/muted/overdrive/distortion/harmonics); 32–39 is bass, kept out on purpose.
const GUITAR_PROGRAM_MIN = 24
const GUITAR_PROGRAM_MAX = 31

interface GuitarTrackOption {
  index: number
  name: string
}

interface SelectOption {
  value: string
  labelKey: string
}

async function findGuitarTracks(buffer: ArrayBuffer): Promise<GuitarTrackOption[]> {
  const alphaTab = await import('@coderline/alphatab')
  const container = document.createElement('div')
  const api = new alphaTab.AlphaTabApi(container, {
    core: { useWorkers: false },
    player: { playerMode: alphaTab.PlayerMode.Disabled },
  })
  try {
    return await new Promise<GuitarTrackOption[]>((resolve, reject) => {
      api.error.on(() => reject(new Error('Could not parse the Guitar Pro file')))
      api.scoreLoaded.on((score) => {
        const tracks = score.tracks
          .map((t, index) => ({ index, name: t.name, program: t.playbackInfo.program }))
          .filter((t) => t.program >= GUITAR_PROGRAM_MIN && t.program <= GUITAR_PROGRAM_MAX)
          .map(({ index, name }) => ({ index, name }))
        resolve(tracks)
      })
      api.load(new Uint8Array(buffer))
    })
  } finally {
    api.destroy()
  }
}

@Component({
  selector: 'app-guitar-pro-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    Button,
    Card,
    Select,
    InputText,
    Message,
    Toast,
    Skeleton,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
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
        flex: 1;
        text-align: center;
        margin: 0;
        font-size: 1.1rem;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .validation-bar {
        padding: 0 24px 12px;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 16px;
      }
      .field:last-child {
        margin-bottom: 0;
      }
      .field label {
        font-size: var(--text-sm);
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      .file-row {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .file-name {
        font-size: var(--text-sm);
        color: var(--text-color);
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .sticky-header__bar h1 {
          font-size: var(--text-base);
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button
          [text]="true"
          icon="pi pi-arrow-left"
          [ariaLabel]="'action.back' | translate"
          (onClick)="navigateBack()"
        />
        <h1>
          @if (isEditMode()) {
            {{ exercise()?.name }}
          } @else {
            {{ 'exercise.guitar_pro.new_title' | translate }}
          }
        </h1>
        @if (loading()) {
          <p-skeleton width="80px" height="36px" />
        } @else {
          <p-button
            [label]="'action.save' | translate"
            [disabled]="!canSave()"
            (onClick)="onSave()"
          />
        }
      </div>
      @if (isTouched() && !canSave()) {
        <div class="validation-bar">
          <app-validation-summary [items]="pendingValidations()" />
        </div>
      }
    </div>

    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="150px" styleClass="w-full" />
      </div>
    }

    @if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'exercise.load_error' | translate" />
      </div>
    }

    @if (!loading() && !loadError()) {
      <div class="page-content">
        <app-exercise-form-base-fields
          #baseFields
          [form]="form"
          [exerciseId]="exercise()?.id ?? null"
          [exerciseToFill]="exercise()"
          (touched)="isTouched.set(true)"
        />

        <p-card [header]="'exercise.guitar_pro.section_config' | translate">
          <div class="field">
            <label for="gp-file">{{ 'exercise.guitar_pro.file_label' | translate }}</label>
            <div class="file-row">
              <input
                #fileInput
                id="gp-file"
                type="file"
                accept=".gp,.gp3,.gp4,.gp5,.gpx"
                (change)="onFileSelected($event)"
              />
              @if (fileName()) {
                <span class="file-name">{{ fileName() }}</span>
              }
            </div>
            @if (parsingFile()) {
              <p-message severity="info" [text]="'exercise.guitar_pro.parsing' | translate" />
            }
            @if (parseError()) {
              <p-message severity="error" [text]="'exercise.guitar_pro.parse_error' | translate" />
            }
            @if (isTouched() && !hasFile()) {
              <p-message
                severity="error"
                [text]="'validation.guitar_pro.file_required' | translate"
              />
            }
          </div>

          @if (guitarTracks().length > 1) {
            <div class="field">
              <label for="gp-track">{{ 'exercise.guitar_pro.track_label' | translate }}</label>
              <p-select
                id="gp-track"
                [options]="guitarTracks()"
                [ngModel]="trackIndex()"
                (ngModelChange)="trackIndex.set($event)"
                optionLabel="name"
                optionValue="index"
                styleClass="w-full"
              />
            </div>
          }

          @if (hasFile() && guitarTracks().length === 0 && !parsingFile() && !parseError()) {
            <p-message
              severity="warn"
              [text]="'exercise.guitar_pro.no_guitar_tracks' | translate"
            />
          }

          <div class="field">
            <label for="gp-artist">{{ 'exercise.artist_composer' | translate }}</label>
            <input id="gp-artist" pInputText [(ngModel)]="artist" style="width:100%" />
          </div>

          <div class="field">
            <label for="gp-status">{{ 'exercise.repertoire_status' | translate }}</label>
            @if (statusOptionsLoading()) {
              <p-skeleton height="40px" />
            } @else {
              <p-select
                id="gp-status"
                [options]="statusOptions()"
                [ngModel]="pieceStatusKey()"
                (ngModelChange)="pieceStatusKey.set($event)"
                optionLabel="labelKey"
                optionValue="value"
                styleClass="w-full"
              >
                <ng-template #selectedItem let-opt>{{ opt.labelKey | translate }}</ng-template>
                <ng-template #item let-opt>{{ opt.labelKey | translate }}</ng-template>
              </p-select>
            }
          </div>
        </p-card>
      </div>
    }
  `,
})
export class GuitarProExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent
  @ViewChild('fileInput') private readonly fileInputRef?: ElementRef<HTMLInputElement>

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly guitarProFileService = inject(GuitarProFileService)
  private readonly catalogSvc = inject(CatalogService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)

  readonly fileName = signal<string | null>(null)
  readonly parsingFile = signal(false)
  readonly parseError = signal(false)
  readonly guitarTracks = signal<GuitarTrackOption[]>([])
  readonly trackIndex = signal(0)
  readonly artist = signal('')
  readonly pieceStatusKey = signal('')
  readonly statusOptionsLoading = signal(true)
  readonly statusOptions = signal<SelectOption[]>([])

  /** Set once a file has been staged (create mode) or already exists on the exercise (edit mode). */
  private readonly stagedFileSig = signal<File | null>(null)
  private readonly existingFilePathSig = signal('')
  private readonly existingOriginalFilenameSig = signal('')
  readonly hasFile = computed(() => !!this.stagedFileSig() || !!this.existingFilePathSig())

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly canSave = computed(() => {
    this.formValue()
    return this.form.valid && this.hasFile() && !this.parsingFile() && !this.parseError()
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched()) return []
    const v = this.formValue()
    const items: ValidationItem[] = []
    if (!v.name?.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    if (v.difficulty === null || v.difficulty === undefined)
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    if (!v.categoryIds?.length)
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    if (!this.hasFile())
      items.push({ key: 'validation.guitar_pro.file_required', fieldId: 'gp-file' })
    return items
  })

  async ngOnInit(): Promise<void> {
    void this.loadStatusOptions()

    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      await this.fillFromExercise(this.exerciseInput)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  async onFileSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return

    this.isTouched.set(true)
    this.stagedFileSig.set(file)
    this.existingFilePathSig.set('')
    this.existingOriginalFilenameSig.set('')
    this.fileName.set(file.name)
    await this.parseFile(file)
  }

  private async parseFile(file: File): Promise<void> {
    this.parsingFile.set(true)
    this.parseError.set(false)
    this.guitarTracks.set([])
    try {
      const buffer = await file.arrayBuffer()
      const tracks = await findGuitarTracks(buffer)
      this.guitarTracks.set(tracks)
      this.trackIndex.set(tracks[0]?.index ?? 0)
    } catch {
      this.parseError.set(true)
    } finally {
      this.parsingFile.set(false)
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const base = extractBaseExercisePayload(this.form)
    const commonFields = {
      artistComposer: null,
      pieceStatusKey: this.pieceStatusKey() || null,
    }

    try {
      if (this.isEditMode()) {
        const exerciseId = this.exercise()!.id
        const stagedFile = this.stagedFileSig()
        if (stagedFile) {
          const uploaded = await this.guitarProFileService.upload(exerciseId, stagedFile)
          await this.exerciseService.update(exerciseId, {
            ...base,
            ...commonFields,
            type: 'guitar_pro' as const,
            payload: {
              version: 1,
              filePath: uploaded.filePath,
              originalFilename: uploaded.originalFilename,
              trackIndex: this.trackIndex(),
              artist: this.artist() || null,
            },
          })
        } else {
          await this.exerciseService.update(exerciseId, {
            ...base,
            ...commonFields,
            type: 'guitar_pro' as const,
            payload: {
              version: 1,
              filePath: this.existingFilePathSig(),
              originalFilename: this.existingOriginalFilenameSig(),
              trackIndex: this.trackIndex(),
              artist: this.artist() || null,
            },
          })
        }
      } else {
        const created = await this.exerciseService.create({
          ...base,
          ...commonFields,
          type: 'guitar_pro' as const,
          payload: { version: 1, filePath: '', originalFilename: '', trackIndex: 0, artist: null },
        })
        const uploaded = await this.guitarProFileService.upload(created.id, this.stagedFileSig()!)
        await this.exerciseService.update(created.id, {
          payload: {
            version: 1,
            filePath: uploaded.filePath,
            originalFilename: uploaded.originalFilename,
            trackIndex: this.trackIndex(),
            artist: this.artist() || null,
          },
        })

        const staged = this.baseFields?.getStagedFiles() ?? []
        for (const file of staged) {
          await this.attachmentService.upload(created.id, file)
        }
        for (const ref of this.baseFields?.getBufferedBookRefs() ?? []) {
          await this.bookRefService.create(created.id, ref)
        }
      }
      void this.router.navigate(['/exercises'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('exercise.save_error'),
      })
    }
  }

  private async fillFromExercise(ex: Exercise): Promise<void> {
    const p = ex.payload as Record<string, unknown> | undefined
    this.artist.set((p?.['artist'] as string | null) ?? '')
    this.pieceStatusKey.set(ex.pieceStatusKey ?? '')
    this.trackIndex.set((p?.['trackIndex'] as number | undefined) ?? 0)
    this.existingFilePathSig.set((p?.['filePath'] as string | undefined) ?? '')
    this.existingOriginalFilenameSig.set((p?.['originalFilename'] as string | undefined) ?? '')
    this.fileName.set(this.existingOriginalFilenameSig() || null)

    const url = p?.['url'] as string | undefined
    if (url) {
      this.parsingFile.set(true)
      try {
        const res = await fetch(url)
        const buffer = await res.arrayBuffer()
        const tracks = await findGuitarTracks(buffer)
        this.guitarTracks.set(tracks)
      } catch {
        this.parseError.set(true)
      } finally {
        this.parsingFile.set(false)
      }
    }
  }

  private async loadStatusOptions(): Promise<void> {
    this.statusOptionsLoading.set(true)
    try {
      const entries = (await this.catalogSvc.getValues('repertoire_status')) as CatalogEntry[]
      this.statusOptions.set([
        { value: '', labelKey: 'exercise.status_none' },
        ...entries.map((e) => ({ value: e.key, labelKey: e.i18nKey })),
      ])
    } finally {
      this.statusOptionsLoading.set(false)
    }
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      await this.fillFromExercise(ex)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }
}
