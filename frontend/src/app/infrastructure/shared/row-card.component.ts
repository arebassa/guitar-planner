import { Component, input, output } from '@angular/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Tooltip } from 'primeng/tooltip'
import { CardAction, MetaChip, TitleIcon } from './card.model'

/**
 * Self-contained list-mode row, shared across /library/* and exercises-page
 * (not specific to either) — owns the container (border, min-height,
 * hover), fixed title/description/meta typography, and the actions row.
 * Every visual property comes from typed inputs — no ng-content anywhere —
 * so no page can reintroduce the icon-color drift that motivated this
 * component (some rows' action buttons were missing severity="secondary",
 * rendering in the primary color instead of the muted gray every other
 * page used). See ADR-0060, ADR-0061 and specs/ui/row-card.spec.md.
 */
@Component({
  selector: 'app-row-card',
  standalone: true,
  imports: [Button, Tag, Tooltip],
  styles: [
    `
      .row-card {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 56px;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: var(--surface-card);
        cursor: pointer;
        transition:
          border-color 0.15s,
          opacity 0.15s;
      }

      .row-card:hover {
        border-color: var(--surface-hover);
      }

      .row-card.dimmed {
        opacity: 0.55;
      }

      .row-card__leading,
      .row-card__leading-placeholder {
        width: 48px;
        height: 64px;
        flex-shrink: 0;
        border-radius: 4px;
        background: var(--surface-ground);
        border: 1px solid var(--surface-border);
      }

      .row-card__leading {
        object-fit: cover;
      }

      .row-card__leading-placeholder {
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text-color-secondary);
        font-size: 1.2rem;
      }

      .row-card__content {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .row-card__title-row {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      .row-card__title {
        font-size: var(--text-base);
        font-weight: 600;
        color: var(--text-color);
        line-height: 1.3;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .row-card__title-icon {
        font-size: 13px;
        flex-shrink: 0;
      }

      .row-card__description {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .row-card__meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }

      .row-card__meta-text {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }

      .row-card__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }

      @media (max-width: 767px) {
        .row-card__meta {
          display: none;
        }
      }
    `,
  ],
  template: `
    <div class="row-card" [class.dimmed]="dimmed()" (click)="rowClick.emit()">
      @if (leadingImageUrl() !== undefined) {
        @if (leadingImageUrl()) {
          <img class="row-card__leading" [src]="leadingImageUrl()" [alt]="title()" />
        } @else {
          <div class="row-card__leading-placeholder">
            <i [class]="leadingPlaceholderIcon()"></i>
          </div>
        }
      }

      <div class="row-card__content">
        <div class="row-card__title-row">
          <span class="row-card__title">{{ title() }}</span>
          @if (titleIcon(); as icon) {
            <i
              class="row-card__title-icon"
              [class]="icon.icon"
              [style.color]="icon.color ?? null"
            ></i>
          }
        </div>

        @if (description()) {
          <span class="row-card__description">{{ description() }}</span>
        }

        @if (metaChips().length > 0) {
          <div class="row-card__meta">
            @for (chip of metaChips(); track $index) {
              @if (chip.severity) {
                <p-tag [value]="chip.label" [severity]="chip.severity" />
              } @else {
                <span class="row-card__meta-text">{{ chip.label }}</span>
              }
            }
          </div>
        }
      </div>

      <div class="row-card__actions" (click)="$event.stopPropagation()">
        @for (action of actions(); track $index) {
          <p-button
            [text]="true"
            [severity]="action.severity ?? 'secondary'"
            [icon]="action.icon"
            [ariaLabel]="action.ariaLabel"
            [disabled]="action.disabled ?? false"
            [pTooltip]="action.tooltip ?? undefined"
            (onClick)="action.onClick()"
          />
        }
      </div>
    </div>
  `,
})
export class RowCardComponent {
  readonly title = input.required<string>()
  readonly titleIcon = input<TitleIcon | null>(null)
  readonly description = input<string | null>(null)
  readonly metaChips = input<MetaChip[]>([])
  readonly actions = input<CardAction[]>([])
  readonly dimmed = input<boolean>(false)
  readonly leadingImageUrl = input<string | null | undefined>(undefined)
  readonly leadingPlaceholderIcon = input<string>('pi pi-image')
  readonly rowClick = output<void>()
}
