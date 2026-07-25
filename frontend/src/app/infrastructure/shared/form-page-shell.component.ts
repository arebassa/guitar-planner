import {
  Component,
  ContentChild,
  Directive,
  EventEmitter,
  Input,
  Output,
  TemplateRef,
  ViewEncapsulation,
} from '@angular/core'
import { NgClass, NgTemplateOutlet } from '@angular/common'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Tooltip } from 'primeng/tooltip'
import { ValidationSummaryComponent, ValidationItem } from './validation-summary.component'

@Directive({
  selector: 'ng-template[formPageShellContent]',
  standalone: true,
})
export class FormPageShellContentDirective {
  constructor(readonly template: TemplateRef<unknown>) {}
}

@Component({
  selector: 'app-form-page-shell',
  standalone: true,
  imports: [
    NgClass,
    NgTemplateOutlet,
    TranslatePipe,
    Button,
    Message,
    Skeleton,
    Tooltip,
    ValidationSummaryComponent,
  ],
  encapsulation: ViewEncapsulation.None,
  styles: [
    `
      .form-page-shell__header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .form-page-shell__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .form-page-shell__title {
        margin: 0;
        font-size: var(--text-lg);
        font-weight: 700;
        flex: 1;
      }
      .form-page-shell__actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .form-page-shell__validation-bar {
        padding: 0 24px 12px;
      }
      .form-page-shell__content {
        margin: 0 auto;
        padding: 24px 0 48px;
      }
      .form-page-shell__content--narrow {
        max-width: 640px;
      }
      .form-page-shell__content--default {
        max-width: 960px;
      }
      .form-page-shell__content--fluid {
        max-width: none;
        padding: 24px;
      }
      .form-page-shell .mb-4 {
        margin-bottom: 16px;
      }
      @media (max-width: 767px) {
        .form-page-shell__content,
        .form-page-shell__content--fluid {
          padding: 0 0 32px;
        }
        .form-page-shell__content--default {
          padding-left: 16px;
          padding-right: 16px;
        }
      }
    `,
  ],
  template: `
    <div class="form-page-shell">
      <div class="form-page-shell__header">
        <div class="form-page-shell__bar">
          <p-button
            [text]="true"
            icon="pi pi-arrow-left"
            [ariaLabel]="'action.back' | translate"
            (onClick)="back.emit()"
          />
          <h1 class="form-page-shell__title">
            @if (titleText !== null) {
              {{ titleText }}
            } @else {
              {{ titleKey | translate }}
            }
          </h1>
          <div class="form-page-shell__actions">
            <ng-content select="[header-actions]" />
            @if (showSaveButton) {
              @if (loading) {
                <p-skeleton width="80px" height="36px" />
              } @else {
                <span [pTooltip]="saveTooltip ?? ''" tooltipPosition="top">
                  <p-button
                    [label]="'action.save' | translate"
                    [disabled]="!canSave"
                    (onClick)="save.emit()"
                  />
                </span>
              }
            }
          </div>
        </div>
        @if (validationItems.length > 0) {
          <div class="form-page-shell__validation-bar">
            <app-validation-summary [items]="validationItems" />
          </div>
        }
      </div>

      <div class="form-page-shell__content" [ngClass]="contentClass">
        @if (loading) {
          <p-skeleton height="56px" styleClass="mb-4" />
          <p-skeleton [height]="largeSkeletonHeight" styleClass="mb-4" />
          <p-skeleton height="120px" />
        } @else if (loadError) {
          <p-message severity="error" [text]="loadErrorKey | translate" />
        } @else {
          <ng-container [ngTemplateOutlet]="contentTemplate?.template ?? null" />
        }
      </div>
    </div>
  `,
})
export class FormPageShellComponent {
  @ContentChild(FormPageShellContentDirective) contentTemplate?: FormPageShellContentDirective
  @Input({ required: true }) titleKey = ''
  @Input() titleText: string | null = null
  @Input() loading = false
  @Input() loadError = false
  @Input() loadErrorKey = 'common.error'
  @Input() contentWidth: 'narrow' | 'default' | 'fluid' = 'narrow'
  @Input() largeSkeletonHeight = '120px'
  /** Off by default so the 4 existing (non-Exercise) consumers, whose own
   *  projected form renders its own save button, are unaffected. */
  @Input() showSaveButton = false
  @Input() canSave = false
  @Input() saveTooltip: string | null = null
  @Input() validationItems: ValidationItem[] = []
  @Output() readonly back = new EventEmitter<void>()
  @Output() readonly save = new EventEmitter<void>()

  get contentClass(): string {
    return `form-page-shell__content--${this.contentWidth}`
  }
}
