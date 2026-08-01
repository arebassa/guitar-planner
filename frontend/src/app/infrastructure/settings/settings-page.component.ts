import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
  ChangeDetectorRef,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { SelectButton } from 'primeng/selectbutton'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { UserSettingsService } from '../../application/user-settings.service'
import {
  DEFAULT_KEYBINDINGS,
  type ExecutionKeybindings,
  type InstructionsGatePreference,
} from '../../domain/user-settings'

type KeybindingKey = keyof ExecutionKeybindings

const KEYBINDING_ROWS: { key: KeybindingKey; labelI18n: string }[] = [
  { key: 'increment', labelI18n: 'settings.keybindings.increment' },
  { key: 'reset', labelI18n: 'settings.keybindings.reset' },
  { key: 'fail', labelI18n: 'settings.keybindings.fail' },
  { key: 'register', labelI18n: 'settings.keybindings.register' },
  { key: 'skip', labelI18n: 'settings.keybindings.skip' },
  { key: 'nextNote', labelI18n: 'settings.keybindings.next_note' },
]

function normalizeKey(raw: string): string {
  if (raw === ' ') return 'Space'
  return raw
}

function displayKey(key: string): string {
  if (key === 'Space') return '␣ Space'
  if (key === 'Enter') return '↵ Enter'
  if (key === 'Escape') return 'Esc'
  if (key === 'Backspace') return '⌫ Backspace'
  if (key === 'Tab') return '⇥ Tab'
  if (key === 'ArrowUp') return '↑'
  if (key === 'ArrowDown') return '↓'
  if (key === 'ArrowLeft') return '←'
  if (key === 'ArrowRight') return '→'
  return key.length === 1 ? key.toUpperCase() : key
}

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, SelectButton, Toast],
  providers: [MessageService],
  styles: [
    `
      .kb-table {
        width: 100%;
        border-collapse: collapse;
      }
      .kb-table tr {
        border-bottom: 1px solid var(--surface-border);
      }
      .kb-table tr:last-child {
        border-bottom: none;
      }
      .kb-table td {
        padding: 14px 0;
        vertical-align: middle;
      }
      .kb-label {
        font-size: var(--text-sm);
        color: var(--text-color);
        font-weight: 500;
        width: 100%;
      }
      .kb-badge {
        display: inline-flex;
        align-items: center;
        padding: 4px 10px;
        border-radius: var(--radius-sm);
        font-size: var(--text-sm);
        font-family: var(--font-mono);
        font-weight: 600;
        background: var(--surface-hover);
        border: 1px solid var(--surface-border);
        color: var(--text-color);
        white-space: nowrap;
        min-width: 80px;
        justify-content: center;
      }
      .kb-capture {
        display: inline-flex;
        align-items: center;
        padding: 4px 10px;
        border-radius: var(--radius-sm);
        font-size: var(--text-sm);
        font-weight: 500;
        background: var(--primary-pale);
        border: 1px solid var(--primary-color);
        color: var(--primary-color);
        white-space: nowrap;
        min-width: 140px;
        justify-content: center;
        animation: pulse 1s ease-in-out infinite alternate;
      }
      @keyframes pulse {
        from {
          opacity: 0.7;
        }
        to {
          opacity: 1;
        }
      }
      .kb-actions {
        display: flex;
        gap: 6px;
        align-items: center;
        justify-content: flex-end;
        width: 120px;
      }
    `,
  ],
  template: `
    <p-toast position="top-right" />

    <div class="page-content">
      <div class="section-header">
        <div>
          <h1 class="page-title">{{ 'settings.title' | translate }}</h1>
          <p style="color:var(--text-color-secondary);margin-top:4px;font-size:var(--text-sm)">
            {{ 'settings.subtitle' | translate }}
          </p>
        </div>
      </div>

      @if (loading()) {
        <p style="color:var(--text-color-secondary)">{{ 'common.loading' | translate }}</p>
      } @else {
        <div class="card">
          <div style="margin-bottom:16px">
            <h2 style="font-size:var(--text-lg);font-weight:600;margin-bottom:4px">
              {{ 'settings.keybindings.title' | translate }}
            </h2>
            <p style="color:var(--text-color-secondary);font-size:var(--text-sm)">
              {{ 'settings.keybindings.subtitle' | translate }}
            </p>
          </div>

          <table class="kb-table">
            @for (row of rows; track row.key) {
              <tr>
                <td class="kb-label">{{ row.labelI18n | translate }}</td>
                <td style="padding:14px 12px;text-align:center">
                  @if (capturing() === row.key) {
                    <span class="kb-capture">
                      {{ 'settings.keybindings.capture_hint' | translate }}
                    </span>
                  } @else {
                    <span class="kb-badge">{{ displayKey(draft()[row.key]) }}</span>
                  }
                </td>
                <td class="kb-actions">
                  @if (capturing() === row.key) {
                    <p-button
                      [label]="'action.cancel' | translate"
                      size="small"
                      severity="secondary"
                      [outlined]="true"
                      (onClick)="cancelCapture()"
                    />
                  } @else {
                    <p-button
                      [label]="'settings.keybindings.change' | translate"
                      size="small"
                      severity="secondary"
                      [outlined]="true"
                      [disabled]="capturing() !== null"
                      (onClick)="startCapture(row.key)"
                    />
                  }
                </td>
              </tr>
            }
          </table>
        </div>

        <div class="card">
          <div style="margin-bottom:16px">
            <h2 style="font-size:var(--text-lg);font-weight:600;margin-bottom:4px">
              {{ 'settings.instructions_gate.title' | translate }}
            </h2>
            <p style="color:var(--text-color-secondary);font-size:var(--text-sm)">
              {{ 'settings.instructions_gate.subtitle' | translate }}
            </p>
          </div>

          <div class="field">
            <p-selectbutton
              [options]="instructionsGateOptions"
              optionLabel="label"
              optionValue="value"
              [allowEmpty]="false"
              [ngModel]="instructionsGateDraft()"
              (ngModelChange)="instructionsGateDraft.set($event)"
            >
              <ng-template #item let-opt>
                <span>{{ opt.label | translate }}</span>
              </ng-template>
            </p-selectbutton>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end">
          <p-button
            [label]="'action.save' | translate"
            severity="primary"
            [loading]="saving()"
            [disabled]="!dirty() || capturing() !== null"
            (onClick)="save()"
          />
        </div>
      }
    </div>
  `,
})
export class SettingsPageComponent implements OnInit, OnDestroy {
  private readonly svc = inject(UserSettingsService)
  private readonly msg = inject(MessageService)
  private readonly t = inject(TranslateService)
  private readonly cdr = inject(ChangeDetectorRef)

  protected readonly rows = KEYBINDING_ROWS
  protected readonly displayKey = displayKey

  protected readonly loading = signal(true)
  protected readonly saving = signal(false)
  protected readonly capturing = signal<KeybindingKey | null>(null)
  protected readonly draft = signal<ExecutionKeybindings>({ ...DEFAULT_KEYBINDINGS })
  protected readonly original = signal<ExecutionKeybindings>({ ...DEFAULT_KEYBINDINGS })

  protected readonly instructionsGateDraft = signal<InstructionsGatePreference>('respect_exercise')
  protected readonly instructionsGateOriginal =
    signal<InstructionsGatePreference>('respect_exercise')

  // One shared dirty/save for the whole page — keybindings and the
  // Instructions Gate preference are unrelated settings, but the page has a
  // single Guardar button covering both, not one per section.
  protected readonly dirty = computed(() => {
    const d = this.draft()
    const o = this.original()
    const keybindingsDirty = (Object.keys(d) as KeybindingKey[]).some((k) => d[k] !== o[k])
    return keybindingsDirty || this.instructionsGateDraft() !== this.instructionsGateOriginal()
  })

  protected readonly instructionsGateOptions: {
    label: string
    value: InstructionsGatePreference
  }[] = [
    { label: 'settings.instructions_gate.option_respect_exercise', value: 'respect_exercise' },
    { label: 'settings.instructions_gate.option_always', value: 'always' },
    { label: 'settings.instructions_gate.option_never', value: 'never' },
  ]

  private boundKeydown: ((e: KeyboardEvent) => void) | null = null

  async ngOnInit(): Promise<void> {
    try {
      const settings = await this.svc.get()
      const resolved = settings.keybindings ?? DEFAULT_KEYBINDINGS
      this.draft.set({ ...resolved })
      this.original.set({ ...resolved })

      const gatePref = settings.instructionsGatePreference ?? 'respect_exercise'
      this.instructionsGateDraft.set(gatePref)
      this.instructionsGateOriginal.set(gatePref)
    } finally {
      this.loading.set(false)
    }
  }

  ngOnDestroy(): void {
    this.removeKeyListener()
  }

  protected startCapture(key: KeybindingKey): void {
    this.capturing.set(key)
    this.boundKeydown = (e: KeyboardEvent) => this.onKeydown(e)
    document.addEventListener('keydown', this.boundKeydown)
  }

  protected cancelCapture(): void {
    this.capturing.set(null)
    this.removeKeyListener()
  }

  protected async save(): Promise<void> {
    this.saving.set(true)
    try {
      const settings = await this.svc.updateSettingsPage({
        keybindings: this.draft(),
        instructionsGatePreference: this.instructionsGateDraft(),
      })
      const resolvedKeybindings = settings.keybindings ?? DEFAULT_KEYBINDINGS
      this.draft.set({ ...resolvedKeybindings })
      this.original.set({ ...resolvedKeybindings })
      const resolvedGatePref = settings.instructionsGatePreference ?? 'respect_exercise'
      this.instructionsGateDraft.set(resolvedGatePref)
      this.instructionsGateOriginal.set(resolvedGatePref)
      this.msg.add({
        severity: 'success',
        summary: this.t.instant('settings.saved'),
        life: 3000,
      })
    } catch {
      this.msg.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        life: 4000,
      })
    } finally {
      this.saving.set(false)
    }
  }

  private onKeydown(e: KeyboardEvent): void {
    e.preventDefault()
    const key = this.capturing()
    if (!key) return
    const normalized = normalizeKey(e.key)
    this.draft.update((d) => ({ ...d, [key]: normalized }))
    this.capturing.set(null)
    this.removeKeyListener()
    this.cdr.markForCheck()
  }

  private removeKeyListener(): void {
    if (this.boundKeydown) {
      document.removeEventListener('keydown', this.boundKeydown)
      this.boundKeydown = null
    }
  }
}
