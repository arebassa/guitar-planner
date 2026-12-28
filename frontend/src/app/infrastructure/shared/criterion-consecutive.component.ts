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
  ElementRef,
  inject,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { DEFAULT_KEYBINDINGS, type ExecutionKeybindings } from '../../domain/user-settings'
import type { SuccessCriterionPayload } from '../../domain/practice'
import { CriterionProgressRingComponent } from './criterion-progress-ring.component'
import { isShortcutBlocked } from './shortcut'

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
  imports: [TranslatePipe, Button, Tooltip, CriterionProgressRingComponent],
  styles: [
    `
      .criterion-counter {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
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

      .criterion-counter--compact {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        padding: 12px;
        gap: 8px;
      }
    `,
  ],
  template: `
    <div
      class="criterion-counter"
      [class.criterion-counter--reached]="reached()"
      [class.criterion-counter--compact]="compact"
    >
      <app-criterion-progress-ring
        [current]="count()"
        [goal]="criterion.count ?? 0"
        [reached]="reached()"
        [size]="compact ? 'compact' : 'normal'"
      />

      <div class="criterion-counter__buttons">
        <div class="btn-wrap">
          <p-button
            icon="pi pi-refresh"
            [rounded]="true"
            [size]="compact ? 'small' : undefined"
            severity="secondary"
            [ariaLabel]="'execution.criterion.btn.reset' | translate"
            [pTooltip]="compact ? ('execution.criterion.btn.reset' | translate) : undefined"
            (onClick)="reset()"
          />
          @if (!isTouch && !compact) {
            <span class="kb-hint">{{ keyLabel(kb.reset) }}</span>
          }
        </div>
        <div class="btn-wrap">
          <p-button
            [label]="compact ? undefined : ('execution.criterion.consecutive.fail' | translate)"
            [icon]="compact ? 'pi pi-times' : undefined"
            [rounded]="true"
            [size]="compact ? 'small' : undefined"
            severity="danger"
            [ariaLabel]="'execution.criterion.btn.fail' | translate"
            [pTooltip]="compact ? ('execution.criterion.btn.fail' | translate) : undefined"
            (onClick)="fail()"
          />
          @if (!isTouch && !compact) {
            <span class="kb-hint">{{ keyLabel(kb.fail) }}</span>
          }
        </div>
        <div class="btn-wrap">
          <p-button
            icon="pi pi-plus"
            [rounded]="true"
            [size]="compact ? 'small' : undefined"
            severity="primary"
            [ariaLabel]="'execution.criterion.btn.increment' | translate"
            [pTooltip]="compact ? ('execution.criterion.btn.increment' | translate) : undefined"
            (onClick)="increment()"
          />
          @if (!isTouch && !compact) {
            <span class="kb-hint">{{ keyLabel(kb.increment) }}</span>
          }
        </div>
      </div>
    </div>
  `,
})
export class CriterionConsecutiveComponent implements OnInit, OnDestroy {
  @Input({ required: true }) criterion!: SuccessCriterionPayload
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() compact = false
  /** The count is kept by the screen: this component is rebuilt when the
   *  maximized view is toggled (issue #641). */
  @Input() set current(value: number) {
    this.count.set(value)
    this.prevReached = value > 0 && value >= (this.criterion?.count ?? 0)
  }

  @Output() countChange = new EventEmitter<number>()
  @Output() reachedChange = new EventEmitter<boolean>()

  protected readonly cdr = inject(ChangeDetectorRef)
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef)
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
    if (isShortcutBlocked(e, this.el.nativeElement)) return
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
