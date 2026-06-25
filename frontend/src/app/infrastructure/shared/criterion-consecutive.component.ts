import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  signal,
  computed,
  ChangeDetectorRef,
  inject,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { DEFAULT_KEYBINDINGS, type ExecutionKeybindings } from '../../domain/user-settings'
import type { SuccessCriterionPayload } from '../../domain/practice'

function keyLabel(key: string): string {
  if (key === 'Space') return '␣'
  if (key === 'Enter') return '↵'
  return key.toUpperCase()
}

function matchesKey(e: KeyboardEvent, key: string): boolean {
  if (key === 'Space') return e.key === ' '
  return e.key.toLowerCase() === key.toLowerCase()
}

const IS_TOUCH = typeof window !== 'undefined' && 'ontouchstart' in window

@Component({
  selector: 'app-criterion-consecutive',
  standalone: true,
  imports: [TranslatePipe, Button],
  styles: [
    `
      .criterion-counter {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
      }
      .criterion-counter__target {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
      }
      .criterion-counter__display {
        display: flex;
        align-items: baseline;
        gap: 6px;
        font-size: var(--text-2xl);
        font-weight: 700;
      }
      .criterion-counter__value {
        color: var(--text-color);
        transition: color 0.2s;
      }
      .criterion-counter--reached .criterion-counter__value {
        color: var(--success-color);
      }
      .criterion-counter__separator,
      .criterion-counter__goal {
        color: var(--text-color-secondary);
        font-size: var(--text-xl);
      }
      .criterion-counter__reached-msg {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--success-color);
        margin: 0;
      }
      .criterion-counter__buttons {
        display: flex;
        gap: 12px;
        align-items: center;
      }
      .kb-hint {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        font-family: var(--font-mono);
        margin-top: 2px;
        display: block;
      }
      .btn-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
      }
      @media (max-width: 640px) {
        .kb-hint {
          display: none;
        }
      }
    `,
  ],
  template: `
    <div class="criterion-counter" [class.criterion-counter--reached]="reached()">
      <p class="criterion-counter__target">
        {{ 'execution.criterion.consecutive.target' | translate: { count: criterion.count } }}
      </p>

      <div class="criterion-counter__display">
        <span class="criterion-counter__value">{{ count() }}</span>
        <span class="criterion-counter__separator">/</span>
        <span class="criterion-counter__goal">{{ criterion.count }}</span>
      </div>

      @if (reached()) {
        <p class="criterion-counter__reached-msg">
          {{ 'execution.criterion.consecutive.reached' | translate }}
        </p>
      }

      <div class="criterion-counter__buttons">
        <div class="btn-wrap">
          <p-button
            icon="pi pi-plus"
            [rounded]="true"
            severity="primary"
            [ariaLabel]="'execution.criterion.btn.increment' | translate"
            (onClick)="increment()"
          />
          @if (!isTouch) {
            <span class="kb-hint">{{ keyLabel(kb.increment) }}</span>
          }
        </div>
        <div class="btn-wrap">
          <p-button
            [label]="'execution.criterion.consecutive.fail' | translate"
            [rounded]="true"
            severity="danger"
            [ariaLabel]="'execution.criterion.btn.fail' | translate"
            (onClick)="fail()"
          />
          @if (!isTouch) {
            <span class="kb-hint">{{ keyLabel(kb.fail) }}</span>
          }
        </div>
        <div class="btn-wrap">
          <p-button
            icon="pi pi-refresh"
            [rounded]="true"
            severity="secondary"
            [ariaLabel]="'execution.criterion.btn.reset' | translate"
            (onClick)="reset()"
          />
          @if (!isTouch) {
            <span class="kb-hint">{{ keyLabel(kb.reset) }}</span>
          }
        </div>
      </div>
    </div>
  `,
})
export class CriterionConsecutiveComponent implements OnInit, OnDestroy {
  @Input({ required: true }) criterion!: SuccessCriterionPayload
  @Input() keybindings: ExecutionKeybindings | null = null

  @Output() countChange = new EventEmitter<number>()
  @Output() reachedChange = new EventEmitter<boolean>()

  protected readonly cdr = inject(ChangeDetectorRef)
  protected readonly keyLabel = keyLabel
  protected readonly isTouch = IS_TOUCH

  protected readonly count = signal(0)
  protected readonly reached = computed(() => this.count() >= (this.criterion?.count ?? 0))

  protected get kb(): ExecutionKeybindings {
    return this.keybindings ?? DEFAULT_KEYBINDINGS
  }

  private boundKeydown: ((e: KeyboardEvent) => void) | null = null
  private prevReached = false

  ngOnInit(): void {
    if (!IS_TOUCH) {
      this.boundKeydown = (e: KeyboardEvent) => this.onKeydown(e)
      document.addEventListener('keydown', this.boundKeydown)
    }
  }

  ngOnDestroy(): void {
    if (this.boundKeydown) {
      document.removeEventListener('keydown', this.boundKeydown)
    }
  }

  increment(): void {
    this.count.update((n) => n + 1)
    this.emitChanges()
  }

  fail(): void {
    this.count.set(0)
    this.emitChanges()
  }

  reset(): void {
    this.count.set(0)
    this.emitChanges()
  }

  protected onKeydown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
    const kb = this.kb
    if (matchesKey(e, kb.increment)) {
      e.preventDefault()
      this.increment()
      this.cdr.markForCheck()
    } else if (matchesKey(e, kb.fail)) {
      e.preventDefault()
      this.fail()
      this.cdr.markForCheck()
    } else if (matchesKey(e, kb.reset)) {
      e.preventDefault()
      this.reset()
      this.cdr.markForCheck()
    }
  }

  private emitChanges(): void {
    this.countChange.emit(this.count())
    const r = this.reached()
    if (r !== this.prevReached) {
      this.prevReached = r
      this.reachedChange.emit(r)
    }
  }
}
